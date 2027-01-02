import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Catalog, Character, Period, Stage } from '../data/types'
import type { Cone, ConeMap } from '../plan/cones'
import { canAddToTeam, canSwapIntoTeam, canUseOwnCopy, type Plan, type PlanAction } from '../plan/plan'
import { loadHideAssigned, loadHideBanned, loadRosterView, saveHideAssigned, saveHideBanned, saveRosterView, type HideBannedList, type OwnedMap, type RosterView } from '../plan/storage'
import { eligibility } from '../rules/eligibility'
import { canSetFriend, layoutOf, onlyOne, rosterCount, shownMax, teamsIn } from '../rules/roster'
import { teamOf } from '../rules/teams'
import TeamBoxes from './roster/TeamBoxes'
import EnemyStrip from './roster/EnemyStrip'
import PathMenu from './roster/PathMenu'
import { MULTI_PATH, multiPathName, ownedPaths } from '../data/multiPath'
import { fitBoxHeight } from './roster/fit'
import { ROSTER_GRID_DROP, gridDragId, rosterDragNames, rosterDropAction, type RosterDrag } from './roster/dnd'
import { dragAnnouncements } from './dragAnnouncements'
import Tip from './Tip'

/** Lets a grid tile be dragged into a team spot (tapping still works: drags start after 4 px). */
function GridDrag({ id, dragId, asOwn, children }: { id: string; dragId: string; asOwn: boolean; children: ReactNode }) {
  const data: RosterDrag = { charId: id, ...(asOwn ? { asOwn } : {}) }
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: dragId, data })
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { role, tabIndex, ...attrs } = attributes
  return <div ref={setNodeRef} {...attrs} {...listeners} className={`grid-drag${isDragging ? ' dragging' : ''}`}>{children}</div>
}

function GridDrop({ children }: { children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: ROSTER_GRID_DROP })
  return <div ref={setNodeRef} className={`grid-drop${isOver ? ' over' : ''}`}>{children}</div>
}
import { byRarityThenName } from '../rules/bench'
import Filters, { applyFilter, noFilter } from './Filters'
import Portrait, { portraitLabel } from './Portrait'
import { showTrial } from './eidolon'
import { useToast } from './Toast'

export interface TabProps {
  period: Period; catalog: Catalog; allCharacters: Character[]
  plan: Plan; dispatch: (a: PlanAction) => void; owned: OwnedMap; ownedIds: Set<string>
  /** Your own light cones (the sharer's while viewing their link). */
  cones?: ConeMap
  onCone?: (charId: string, cone: Cone | null) => void
  onEidolon?: (charId: string, eidolon: number | null) => void
  /** Custom only: opens the Trial, Fortune and Fairwind window. */
  onSpecials?: () => void
  /** Custom only: the period's own stages. Given = enemies can be changed. */
  ownStages?: Stage[]
  onNext?: () => void
  /** Opens My characters (only given while on your own plan). */
  onMyCharacters?: () => void
}

export default function RosterTab({ period, catalog, allCharacters, plan, dispatch, owned, ownedIds, cones = {}, onCone = () => {}, onEidolon, onSpecials, ownStages, onNext, onMyCharacters }: TabProps) {
  const toast = useToast()
  const [filter, setFilter] = useState(noFilter)
  const [picking, setPicking] = useState(false)
  const [friendFilter, setFriendFilter] = useState(noFilter)
  const [hideBanned, setHideBanned] = useState(() => ({ mine: loadHideBanned('mine'), friend: loadHideBanned('friend') }))
  const hideChip = (list: HideBannedList) => ({
    on: hideBanned[list],
    onToggle: () => { const on = !hideBanned[list]; setHideBanned(h => ({ ...h, [list]: on })); saveHideBanned(list, on) },
  })
  const [hideAssigned, setHideAssigned] = useState(loadHideAssigned)
  const assignedChip = { on: hideAssigned, onToggle: () => { setHideAssigned(!hideAssigned); saveHideAssigned(!hideAssigned) } }
  // Fairwind characters ignore the ban, so they stay visible.
  const notHidden = (list: HideBannedList) => (c: Character) => !hideBanned[list] || eligibility(c.id, period, catalog).ok
  // Team box picked by tapping its header: tapped characters go into it.
  const [picked, setSelTeam] = useState<number | null>(null)
  const teams = teamsIn(plan, period)
  // The extras are one row to the player but two boxes here: use the first one with room.
  const extrasWithRoom = plan.teams.findIndex((box, t) => t >= teams && box.includes(null))
  // Another plan (a different period, a link) may have no extras.
  const selTeam = picked === null || !plan.teams[picked] ? null : picked >= teams && extrasWithRoom !== -1 ? extrasWithRoom : picked
  const [view, setView] = useState<RosterView>(loadRosterView)
  const pickView = (v: RosterView) => { setView(v); saveRosterView(v) }
  // Stacked view on wide screens: the character box takes whatever height is left so the whole page
  // (banner, teams, footer) fits the window without scrolling, and the teams above never scroll away.
  const charsRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = charsRef.current
    if (!el) return
    const wide = () => typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 901px)').matches
    let frame = 0
    // own-scroll makes the box a scroll container. Without a height of its own it must not be one:
    // it would swallow the mouse wheel (overscroll-behavior) and the page could not scroll.
    const pageScrolls = () => { el.style.maxHeight = ''; el.classList.remove('own-scroll') }
    const fit = () => {
      if (view !== 'stack' || !wide()) { pageScrolls(); return }
      // The main area stretches to fill the window, so spare room shows up as slack inside it
      // rather than as a shorter page: count that slack as negative overflow so the box can grow.
      const tab = el.closest('.roster-tab'), main = tab?.parentElement
      const slack = tab && main ? main.getBoundingClientRect().height - tab.getBoundingClientRect().height : 0
      const h = fitBoxHeight({
        boxHeight: el.getBoundingClientRect().height,
        contentHeight: el.scrollHeight,
        pageOverflow: document.documentElement.scrollHeight - window.innerHeight - Math.max(0, slack),
      })
      if (h === null) { pageScrolls(); return }
      el.classList.add('own-scroll')
      // Shrink for even 1px of overflow (or the page keeps a scrollbar); skip 1px growth so it can't flicker.
      const now = parseFloat(el.style.maxHeight || '0')
      if (h < now || h > now + 1) el.style.maxHeight = `${h}px`
    }
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit) }
    fit()
    window.addEventListener('resize', later)
    // Something above or below changed height (the shared-plan banner, a team row): fit again.
    // The main area changes size when the banner comes or goes; the page changes when it overflows.
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(later) : null
    const main = el.closest('.roster-tab')?.parentElement
    if (main) ro?.observe(main)
    ro?.observe(document.body)
    return () => { window.removeEventListener('resize', later); ro?.disconnect(); cancelAnimationFrame(frame) }
  }, [view])
  const max = shownMax(plan, period)
  const count = rosterCount(plan, period)
  const setExtras = (on: boolean) => {
    const n = plan.teams.slice(teams).flat().filter(Boolean).length
    if (!on && n && !confirm(`Remove the extras? ${n === 1 ? 'The character in them leaves' : `The ${n} characters in them leave`} your roster and every stage.`)) return
    dispatch({ type: 'setExtras', on })
  }

  // Which copy of a trial character is in the roster: the trial version, or your own.
  const isTrialCopy = (id: string) => period.trials.includes(id)
  // Everyone can plan with an upcoming character, but nobody owns one yet.
  const ownsTrial = (id: string) => isTrialCopy(id) && ownedIds.has(id) && !catalog.get(id)?.preview
  const trials = period.trials.map(id => catalog.get(id)).filter((c): c is Character => !!c)
  // Preview characters (before their patch) get their own Upcoming row, always shown like the trials. In Custom one can be a Trial: then only there.
  const upcoming = allCharacters.filter(c => c.preview && !isTrialCopy(c.id)).sort((a, b) => a.preview!.localeCompare(b.preview!, undefined, { numeric: true }))
  // Trailblazer and March 7th: one card for every path. It shows the placed one, else the path picked in its menu
  // (unless it is banned and "Hide banned" is on), else the one you imported (if not banned), else the first path that isn't banned.
  // Before placing, a filter picks among the paths that match it.
  const [pathPicks, setPathPicks] = useState<string[]>([])
  const okPath = (c: Character) => eligibility(c.id, period, catalog).ok
  const pathCards = MULTI_PATH.flatMap(name => {
    const paths = ownedPaths(ownedIds, catalog, name)
    if (!paths.length) return []
    const inRoster = plan.roster.find(id => multiPathName(catalog.get(id)) === name)
    const placed = paths.find(c => c.id === inRoster)?.id
    const hits = applyFilter(paths, filter)
    const from = hits.length ? hits : paths
    const shown = placed ?? (from.find(c => pathPicks.includes(c.id) && (okPath(c) || (period.status === 'custom' && !hideBanned.mine)))
      ?? from.find(c => c.id in owned && okPath(c)) ?? from.find(okPath) ?? from[0]).id
    return [{ paths, placed, shown }]
  })
  const pathMenu = (id: string) => {
    const card = pathCards.find(p => p.paths.some(c => c.id === id))
    if (!card) return null
    const pick = (to: string) => {
      if (!card.placed) { setPathPicks(all => [...all.filter(x => !card.paths.some(c => c.id === x)), to]); return }
      // An old plan can hold two paths of one character.
      if (plan.roster.includes(to) || plan.friend === to) { toast(onlyOne(multiPathName(catalog.get(to))!)); return }
      dispatch({ type: 'setPath', to })
    }
    return <PathMenu current={id} paths={card.paths} catalog={catalog} period={period} onPick={pick} />
  }
  const shownPaths = pathCards.map(p => p.shown).join()

  const mine = useMemo(
    () => applyFilter([...ownedIds].map(id => catalog.get(id))
      .filter((c): c is Character => !!c && !c.preview && (!multiPathName(c) || shownPaths.split(',').includes(c.id))), filter)
      .filter(notHidden('mine'))
      .filter(c => !hideAssigned || !(plan.roster.includes(c.id) || plan.friend === c.id)).sort(byRarityThenName),
    [ownedIds, period, catalog, filter, hideBanned.mine, hideAssigned, plan.roster, plan.friend, shownPaths])

  // One legend line per patch that has preview characters (e.g. 4.8 and 5.0).
  const previewTags = [...new Set(allCharacters.flatMap(c => (c.preview ? [c.preview] : [])))]
  // In the roster but neither a trial nor owned (a saved shared plan, a re-import, removed data): show them so they can be taken out.
  const strays = plan.roster.filter(id => !period.trials.includes(id) && !ownedIds.has(id))

  const remove = (id: string) => dispatch(plan.friend === id ? { type: 'setFriend', charId: null } : { type: 'toggleRoster', charId: id })
  // When the selected box is about to fill up, hand the selection to the next box with room: teams go round
  // all the teams before the extras, and the extras fill up before going back to the teams.
  const afterAdd = () => {
    if (selTeam === null) return
    const box = plan.teams[selTeam]
    if (box.filter(x => !x).length > 1) return
    const boxes = [...plan.teams.keys()]
    const order = [...boxes.slice(selTeam + 1), ...boxes.slice(0, selTeam)]
    const sameKind = (t: number) => (t >= teams) === (selTeam >= teams)
    const next = [...order.filter(sameKind), ...order.filter(t => !sameKind(t))].find(t => plan.teams[t].includes(null))
    setSelTeam(next ?? null)
  }
  const inAs = (id: string, asOwn: boolean) => plan.roster.includes(id) && (!isTrialCopy(id) || asOwn === !!plan.ownTrials?.includes(id))
  const toggle = (id: string, asOwn = false) => {
    if (inAs(id, asOwn) || plan.friend === id) { remove(id); return }
    if (plan.roster.includes(id)) { toast(`${catalog.get(id)?.name ?? id} is already in a team`); return }
    const team = selTeam ?? undefined
    const own = asOwn && isTrialCopy(id)
    const r = canAddToTeam(plan, period, catalog, ownedIds, id, team, own)
    if (!r.ok) { toast(r.reason); return }
    dispatch({ type: 'addToTeam', charId: id, team, ...(own ? { asOwn: true } : {}) })
    afterAdd()
    return true
  }
  // A trial character you own joins as your own copy: say so, and where the trial version is.
  const tellOwn = (id: string) => toast(`Added your own ${catalog.get(id)?.name ?? id}. Tap the light cone to use the trial.`)
  const tapTrial = (id: string) => {
    if (!ownsTrial(id)) toggle(id)
    else if (plan.roster.includes(id)) remove(id)
    else if (toggle(id, true)) tellOwn(id)
  }
  const pickFriend = (id: string) => {
    const r = canSetFriend(plan, period, id, catalog)
    if (!r.ok) { toast(r.reason); return }
    dispatch({ type: 'setFriend', charId: id, team: selTeam ?? undefined })
    if (!plan.friend) afterAdd()
    setPicking(false)
  }

  /** `copy`: 'trial' or 'own' for the two tiles of a trial character you own; otherwise undefined. */
  const tile = (c: Character, onClick: () => void, pressed: boolean, copy?: 'trial' | 'own', extra?: ReactNode, cone?: Cone) => {
    const elig = eligibility(c.id, period, catalog)
    const reason = elig.ok ? undefined : elig.reason
    // For the two tiles of an owned trial character, only the copy that is in the roster shows its team.
    const inTeam = copy && !pressed ? null : teamOf(plan.teams, c.id)
    return (
      <Portrait
        key={c.id} id={c.id} char={c} size={48}
        role="button" tabIndex={0} aria-pressed={pressed}
        aria-label={portraitLabel(c.id, c, [reason, copy === 'trial' ? 'You own this character' : undefined, pressed ? 'in roster' : undefined, inTeam ? (inTeam.team < teams ? `in team ${inTeam.team + 1}` : 'in extras') : undefined])}
        className={pressed ? 'picked' : undefined}
        dimmed={!elig.ok}
        trial={copy ? copy === 'trial' : showTrial(period, owned, c.id)}
        ownedToo={copy === 'trial'}
        fortune={period.fortune.includes(c.id)}
        fairwind={period.fairwind.includes(c.id)}
        eidolon={copy === 'trial' ? undefined : owned[c.id]}
        cone={cone}
        onClick={onClick}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } }}
      >{extra}</Portrait>
    )
  }

  const friend = plan.friend ? catalog.get(plan.friend) : undefined
  const friendElig = friend && eligibility(friend.id, period, catalog)
  const friendBanned = friendElig && !friendElig.ok ? friendElig.reason : undefined

  const [dragging, setDragging] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor),
  )
  const onDragStart = (e: DragStartEvent) => setDragging((e.active.data.current as RosterDrag | undefined)?.charId ?? null)
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null)
    const data = e.active.data.current as RosterDrag | undefined
    if (!data || !e.over) return
    const action = rosterDropAction(data, String(e.over.id))
    if (!action) return
    if (action.type === 'toggleRoster') { remove(data.charId); return }
    if (action.type === 'swapIntoTeam') {
      if (plan.roster.includes(data.charId)) { toast(`${catalog.get(data.charId)?.name ?? data.charId} is already in a team`); return }
      const r = canSwapIntoTeam(plan, period, catalog, ownedIds, data.charId, { team: action.team, spot: action.spot }, action.asOwn)
      if (!r.ok) { toast(r.reason); return }
    }
    dispatch(action)
    if (action.type === 'swapIntoTeam' && ownsTrial(data.charId) && e.active.id === gridDragId(data.charId)) tellOwn(data.charId)
  }
  const draggable = (c: Character, el: ReactNode, asOwn = false, dragId = gridDragId(c.id, asOwn && isTrialCopy(c.id))) =>
    (plan.roster.includes(c.id) || plan.friend === c.id ? el : <GridDrag key={c.id} id={c.id} dragId={dragId} asOwn={asOwn && isTrialCopy(c.id)}>{el}</GridDrag>)

  const teamsCol = (
      <div className="roster-teams" key="teams">
      <TeamBoxes plan={plan} period={period} catalog={catalog} owned={owned} ownsTrial={ownsTrial}
        badge={id => (id !== plan.friend && pathCards.some(p => p.placed === id) ? pathMenu(id) : null)}
        notOwned={id => id !== plan.friend && !period.trials.includes(id) && !ownedIds.has(id)}
        cones={cones} onCone={onCone} onEidolon={onEidolon}
        onFriendEidolon={eidolon => dispatch({ type: 'setFriendEidolon', eidolon })}
        onPlanCone={(charId, cone) => dispatch({ type: 'setPlanCone', charId, cone })}
        onTrialCopy={(charId, trial) => {
          const r = trial ? null : canUseOwnCopy(plan, period, ownedIds, charId)
          if (r && !r.ok) { toast(r.reason); return }
          dispatch({ type: 'setTrialCopy', charId, own: !trial })
        }}
        selected={selTeam} onSelect={setSelTeam} onRemove={remove} onExtras={setExtras}
        onRename={(team, name) => dispatch({ type: 'renameTeam', team, name })}
        onTeamNote={(team, text) => dispatch({ type: 'setTeamNote', team, text })} />
      </div>
  )
  const charsCol = (
      <div className="roster-chars" key="chars" ref={charsRef}>

      <div className="roster-top">
        <section>
          <h3 className="sec-title">Trial characters</h3>
          <div className="tile-row">{trials.map(c => draggable(c, tile(c, () => tapTrial(c.id), plan.roster.includes(c.id), ownsTrial(c.id) ? 'trial' : undefined), ownsTrial(c.id), gridDragId(c.id)))}
            {onSpecials && <button type="button" className="btn" aria-label="Change Trial, Fortune and Fairwind characters" onClick={onSpecials}>Change</button>}
          </div>
        </section>
        {upcoming.length > 0 && (
          <section>
            <h3 className="sec-title">Upcoming</h3>
            <div className="tile-row">{upcoming.map(c => draggable(c, tile(c, () => toggle(c.id), inAs(c.id, false))))}</div>
          </section>
        )}
        <section>
          <h3 className="sec-title">Friend</h3>
          <div className="tile-row">
            {plan.friend && (
              <Portrait id={plan.friend} char={friend} size={48} friend fortune={period.fortune.includes(plan.friend)} fairwind={period.fairwind.includes(plan.friend)}
                eidolon={plan.friendE ?? undefined} dimmed={!!friendBanned} warning={friendBanned} />
            )}
            <button type="button" className="btn" aria-label="Pick a friend character" onClick={() => setPicking(p => !p)}>
              {plan.friend ? 'Change' : '+ Pick friend'}
            </button>
            {plan.friend && <button type="button" className="btn ghost" onClick={() => dispatch({ type: 'setFriend', charId: null })}>Remove</button>}
          </div>
        </section>
      </div>

      {picking && (
        <section className="picker card">
          <h3 className="sec-title">Borrow any character from a friend</h3>
          <Filters value={friendFilter} onChange={setFriendFilter} hideBanned={hideChip('friend')} />
          <div className="tile-grid">{applyFilter(allCharacters, friendFilter).filter(notHidden('friend')).sort(byRarityThenName).map(c => tile(c, () => pickFriend(c.id), plan.friend === c.id))}</div>
        </section>
      )}

      {strays.length > 0 && (
        <section>
          <h3 className="sec-title">In your roster but not owned</h3>
          <p className="muted">Click to take them out of your roster.</p>
          <div className="tile-row">
            {strays.map(id => {
              const c = catalog.get(id)
              return (
                <Portrait key={id} id={id} char={c} size={48} notOwned className="picked"
                  role="button" tabIndex={0} aria-pressed
                  aria-label={portraitLabel(id, c, ['Not owned by you', 'in roster'])}
                  onClick={() => dispatch({ type: 'toggleRoster', charId: id })}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatch({ type: 'toggleRoster', charId: id }) } }} />
              )
            })}
          </div>
        </section>
      )}

      <section>
        <h3 className="sec-title">Your characters</h3>
        {Object.keys(owned).length === 0 && <p className="muted">No characters yet. Open “My characters” at the top to tick the ones you own or import them from HoYoLAB.</p>}
        <Filters value={filter} onChange={setFilter} hideBanned={hideChip('mine')} hideAssigned={assignedChip} onAddEdit={onMyCharacters} />
        <GridDrop><div className="tile-grid">{mine.map(c => draggable(c, tile(c, () => toggle(c.id, true), inAs(c.id, true), isTrialCopy(c.id) ? 'own' : undefined, pathMenu(c.id), cones[c.id]), true))}</div></GridDrop>
      </section>

      <ul className="marker-legend" aria-label="What the markers mean">
        <li><span className="mk mk-picked">✓</span>In your roster</li>
        <li><span className="mk mk-fortune">▲</span>Fortune (buffed)</li>
        <li><span className="mk mk-fairwind">▲</span>Fairwind (ignores ban)</li>
        <li><span className="mk mk-t">T</span>Trial character</li>
        <li><span className="mk mk-own">Owned</span>Trial you already own</li>
        {previewTags.map(t => <li key={t}><span className="mk mk-pre">{t}</span>Coming in {t} (preview)</li>)}
        <li><span className="mk mk-f">F</span>Friend pick</li>
        <li><span className="mk mk-e">E2</span>Eidolon</li>
        <li><span className="mk mk-e">S1</span>Light cone</li>
        <li><span className="mk mk-ban" />Banned this period</li>
      </ul>
      </div>
  )

  return (
    <DndContext sensors={sensors} accessibility={{ announcements: dragAnnouncements(rosterDragNames(plan, catalog, period)) }} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
    <div className="roster-tab">
      <div className="roster-bar card">
        <span className={`counter${count >= max ? ' full' : ''}`}>{count}/{max}</span>
        <Tip id="roster-tip" label="How to build teams">
          Tap a team, then tap characters to fill it, or drag them onto a team spot. Tap a character again to remove it.
          Trials and your friend count toward the {max}.
        </Tip>
        <EnemyStrip stages={layoutOf(plan, period).stages} unconfirmed={period.enemyStatsUnconfirmed}
          edit={ownStages && { ownStages, enemies: plan.enemies, onChange: (stageId, enemy) => dispatch({ type: 'setEnemy', stageId, enemy }) }} />
        {ownStages && <span className="foe-hint">Tap an enemy to change it</span>}
        <span className="bar-space" />
        <span className="view-toggle" role="radiogroup" aria-label="Layout">
          <button type="button" role="radio" aria-checked={view === 'stack'} aria-label="Stacked view" title="Teams on top"
            className={view === 'stack' ? 'on' : ''} onClick={() => pickView('stack')}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="2" width="13" height="4" rx="1" /><rect x="1.5" y="8" width="13" height="6" rx="1" /></svg>
          </button>
          <button type="button" role="radio" aria-checked={view === 'side'} aria-label="Side by side view" title="Characters left, teams right"
            className={view === 'side' ? 'on' : ''} onClick={() => pickView('side')}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="2" width="8" height="12" rx="1" /><rect x="11" y="2" width="3.5" height="12" rx="1" /></svg>
          </button>
        </span>
        <button type="button" className="btn ghost" disabled={count === 0}
          onClick={() => { if (confirm('Clear your roster and friend pick? They will also be taken out of every stage.')) { dispatch({ type: 'clearRoster' }) } }}>
          Clear roster
        </button>
        {onNext && <button type="button" className={`btn ${count >= period.difficulties[plan.difficulty].roster ? 'primary' : ''}`} onClick={onNext}>Next: Stages →</button>}
      </div>

      <div className={`roster-cols view-${view}`}>
        {view === 'side' && charsCol}
        {teamsCol}
        {view === 'stack' && charsCol}
      </div>
    </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }}>
        {dragging ? <Portrait id={dragging} char={catalog.get(dragging)} size={48} className="drag-overlay" /> : null}
      </DragOverlay>
    </DndContext>
  )
}
