import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { useMemo, useState, type ReactNode } from 'react'
import type { Catalog, Character, Period } from '../data/types'
import { canAddToTeam, canSwapIntoTeam, type Plan, type PlanAction } from '../plan/plan'
import type { OwnedMap } from '../plan/storage'
import { eligibility } from '../rules/eligibility'
import { canSetFriend, layoutOf, rosterCount } from '../rules/roster'
import { teamOf } from '../rules/teams'
import TeamBoxes from './roster/TeamBoxes'
import { ROSTER_GRID_DROP, gridDragId, rosterDropAction, type RosterDrag } from './roster/dnd'

/** Lets a grid tile be dragged into a team spot (tapping still works: drags start after 4 px). */
function GridDrag({ id, children }: { id: string; children: ReactNode }) {
  const data: RosterDrag = { charId: id }
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: gridDragId(id), data })
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { role, tabIndex, ...attrs } = attributes
  return <div ref={setNodeRef} {...attrs} {...listeners} className={`grid-drag${isDragging ? ' dragging' : ''}`}>{children}</div>
}

function GridDrop({ children }: { children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: ROSTER_GRID_DROP })
  return <div ref={setNodeRef} className={`grid-drop${isOver ? ' over' : ''}`}>{children}</div>
}
import Filters, { applyFilter, noFilter } from './Filters'
import Portrait, { portraitLabel } from './Portrait'
import { showTrial } from './eidolon'
import { useToast } from './Toast'


export interface TabProps {
  period: Period; catalog: Catalog; allCharacters: Character[]
  plan: Plan; dispatch: (a: PlanAction) => void; owned: OwnedMap; ownedIds: Set<string>
  onNext?: () => void
}

const byRarityThenName = (a: Character, b: Character) => b.rarity - a.rarity || a.name.localeCompare(b.name)

export default function RosterTab({ period, catalog, allCharacters, plan, dispatch, owned, ownedIds, onNext }: TabProps) {
  const toast = useToast()
  const [filter, setFilter] = useState(noFilter)
  const [picking, setPicking] = useState(false)
  const [friendFilter, setFriendFilter] = useState(noFilter)
  // Team box picked by tapping its header: tapped characters go into it.
  const [selTeam, setSelTeam] = useState<number | null>(null)
  const max = layoutOf(plan, period).roster
  const count = rosterCount(plan, period)

  const trials = period.trials.map(id => catalog.get(id)).filter((c): c is Character => !!c)
  const mine = useMemo(
    () => applyFilter([...ownedIds].filter(id => !period.trials.includes(id)).map(id => catalog.get(id)).filter((c): c is Character => !!c), filter)
      .sort(byRarityThenName),
    [ownedIds, period, catalog, filter])

  // In the roster but neither a trial nor owned (a saved shared plan, a re-import, removed data): show them so they can be taken out.
  const strays = plan.roster.filter(id => !period.trials.includes(id) && !ownedIds.has(id))

  const remove = (id: string) => dispatch(plan.friend === id ? { type: 'setFriend', charId: null } : { type: 'toggleRoster', charId: id })
  // When the selected box is about to fill up, hand the selection to the next box with room.
  const afterAdd = () => {
    if (selTeam === null) return
    const box = plan.teams[selTeam]
    if (box.filter(x => !x).length > 1) return
    const order = [...plan.teams.keys()].filter(t => t !== selTeam)
    const next = [...order.filter(t => t > selTeam), ...order.filter(t => t < selTeam)].find(t => plan.teams[t].includes(null))
    setSelTeam(next ?? null)
  }
  const toggle = (id: string) => {
    if (plan.roster.includes(id) || plan.friend === id) { remove(id); return }
    const team = selTeam ?? undefined
    const r = canAddToTeam(plan, period, catalog, ownedIds, id, team)
    if (!r.ok) { toast(r.reason); return }
    dispatch({ type: 'addToTeam', charId: id, team })
    afterAdd()
  }
  const pickFriend = (id: string) => {
    const r = canSetFriend(plan, period, id, catalog)
    if (!r.ok) { toast(r.reason); return }
    dispatch({ type: 'setFriend', charId: id, team: selTeam ?? undefined })
    if (!plan.friend) afterAdd()
    setPicking(false)
  }

  const tile = (c: Character, onClick: () => void, pressed: boolean) => {
    const elig = eligibility(c.id, period, catalog)
    const reason = elig.ok ? undefined : elig.reason
    const inTeam = teamOf(plan.teams, c.id)
    return (
      <Portrait
        key={c.id} id={c.id} char={c} size={48}
        role="button" tabIndex={0} aria-pressed={pressed}
        aria-label={portraitLabel(c.id, c, [reason, pressed ? 'in roster' : undefined, inTeam ? `in team ${inTeam.team + 1}` : undefined])}
        className={pressed ? 'picked' : undefined}
        dimmed={!elig.ok}
        trial={showTrial(period, owned, c.id)}
        fortune={period.fortune.includes(c.id)}
        fairwind={period.fairwind.includes(c.id)}
        eidolon={owned[c.id]}
        team={inTeam ? inTeam.team + 1 : undefined}
        onClick={onClick}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } }}
      />
    )
  }

  const friend = plan.friend ? catalog.get(plan.friend) : undefined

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
      const r = canSwapIntoTeam(plan, period, catalog, ownedIds, data.charId, { team: action.team, spot: action.spot })
      if (!r.ok) { toast(r.reason); return }
    }
    dispatch(action)
  }
  const draggable = (c: Character, el: ReactNode) => (plan.roster.includes(c.id) || plan.friend === c.id ? el : <GridDrag key={c.id} id={c.id}>{el}</GridDrag>)

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
    <div className="roster-tab">
      <div className="roster-bar card">
        <span className={`counter${count >= max ? ' full' : ''}`}>{count}/{max}</span>
        <span className="muted">Tap a team, then tap characters to fill it. Tap again to remove. Trials and your friend count toward the {max}.</span>
        <button type="button" className="btn ghost" disabled={count === 0}
          onClick={() => { if (confirm('Clear your roster and friend pick? They will also be taken out of every stage.')) { dispatch({ type: 'clearRoster' }) } }}>
          Clear roster
        </button>
        {onNext && <button type="button" className={`btn ${count >= max ? 'primary' : ''}`} onClick={onNext}>Next: Stages →</button>}
      </div>

      <TeamBoxes plan={plan} period={period} catalog={catalog} owned={owned}
        notOwned={id => id !== plan.friend && !period.trials.includes(id) && !ownedIds.has(id)}
        selected={selTeam} onSelect={setSelTeam} onRemove={remove}
        onRename={(team, name) => dispatch({ type: 'renameTeam', team, name })} />

      <div className="roster-top">
        <section>
          <h3 className="sec-title">Trial characters</h3>
          <div className="tile-row">{trials.map(c => draggable(c, tile(c, () => toggle(c.id), plan.roster.includes(c.id))))}</div>
        </section>
        <section>
          <h3 className="sec-title">Friend</h3>
          <div className="tile-row">
            {plan.friend && (
              <>
                <Portrait id={plan.friend} char={friend} size={48} friend fortune={period.fortune.includes(plan.friend)} fairwind={period.fairwind.includes(plan.friend)}
                  eidolon={plan.friendE ?? undefined} />
                <select className="e-pick friend-e" aria-label={`Eidolon for friend ${friend?.name ?? plan.friend}`} value={plan.friendE ?? ''}
                  title="Your friend's Eidolon for this character"
                  onChange={e => dispatch({ type: 'setFriendEidolon', eidolon: e.target.value === '' ? null : Number(e.target.value) })}>
                  <option value="">E?</option>
                  {[0, 1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>E{n}</option>)}
                </select>
              </>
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
          <Filters value={friendFilter} onChange={setFriendFilter} />
          <div className="tile-grid">{applyFilter(allCharacters, friendFilter).sort(byRarityThenName).map(c => tile(c, () => pickFriend(c.id), plan.friend === c.id))}</div>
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
        {ownedIds.size === 0 && <p className="muted">No characters yet. Open “My characters” at the top to tick the ones you own or import them from HoYoLAB.</p>}
        <Filters value={filter} onChange={setFilter} />
        <GridDrop><div className="tile-grid">{mine.map(c => draggable(c, tile(c, () => toggle(c.id), plan.roster.includes(c.id))))}</div></GridDrop>
      </section>

      <ul className="marker-legend" aria-label="What the markers mean">
        <li><span className="mk mk-picked">✓</span>In your roster</li>
        <li><span className="mk mk-fortune">▲</span>Fortune (buffed)</li>
        <li><span className="mk mk-fairwind">▲</span>Fairwind (ignores ban)</li>
        <li><span className="mk mk-t">T</span>Trial character</li>
        <li><span className="mk mk-f">F</span>Friend pick</li>
        <li><span className="mk mk-e">E2</span>Eidolon</li>
        <li><span className="mk mk-ban" />Banned this period</li>
      </ul>
    </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }}>
        {dragging ? <Portrait id={dragging} char={catalog.get(dragging)} size={48} className="drag-overlay" /> : null}
      </DragOverlay>
    </DndContext>
  )
}
