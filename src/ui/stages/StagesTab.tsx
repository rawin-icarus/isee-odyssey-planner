import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, pointerWithin, rectIntersection, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { useEffect, useMemo, useState } from 'react'
import type { Stage } from '../../data/types'
import { isBanned, type Problem } from '../../rules/problems'
import { layoutOf, teamsIn } from '../../rules/roster'
import { planStatus, playedStages, type SlotRef } from '../../rules/stages'
import Portrait from '../Portrait'
import type { TabProps } from '../RosterTab'
import { useToast } from '../Toast'
import Pool from './Pool'
import RouteMap from './RouteMap'
import StageCard from './StageCard'
import StatusStrip from './StatusStrip'
import { canPlaceExtra, canSwapSlots, teamName } from '../../plan/plan'
import { dragAnnouncements } from '../dragAnnouncements'
import { POOL_DROP, parseSlotId, stageDragNames, stageOfDrop, type CharDrag, type ExtraDrag, type PoolTeamDrag, type TeamDrag } from './dnd'

const num = (id: string) => id.replace(/\D/g, '')

function sections(stages: Stage[]): { title: string; stages: Stage[] }[] {
  const firstRouted = stages.findIndex(s => s.routeGroup)
  const bosses = stages.filter(s => s.type === 'boss')
  const early = firstRouted === -1 ? stages.filter(s => s.type !== 'boss') : stages.slice(0, firstRouted)
  const middle = stages.filter(s => !early.includes(s) && !bosses.includes(s))
  const range = (list: Stage[]) => `${num(list[0].id)}–${num(list[list.length - 1].id)}`
  const out: { title: string; stages: Stage[] }[] = []
  if (early.length) out.push({ title: `Stages ${range(early)}`, stages: early })
  if (middle.length) {
    const group = middle.find(s => s.routeGroup)?.routeGroup
    out.push({ title: `Stages ${range(middle)}${group ? ` · fork at ${group}, pick a route` : ''}`, stages: middle })
  }
  if (bosses.length) out.push({ title: `Boss stages ${range(bosses)}`, stages: bosses })
  return out
}

/** A single character lands only on places (the one under the pointer), and not on its own stage; whole teams land as before. */
const collision: CollisionDetection = args => {
  const d = args.active.data.current as CharDrag | ExtraDrag | object | undefined
  if (!d || !('char' in d || 'extra' in d)) return rectIntersection(args)
  // On phones the drawer covers some stages: an extra let go over it lands nowhere. Measured live, because it slides.
  const at = args.pointerCoordinates
  const pool = args.droppableContainers.find(c => c.id === POOL_DROP)?.node.current?.getBoundingClientRect()
  if ('extra' in d && at && pool && at.x >= pool.left && at.x <= pool.right && at.y >= pool.top && at.y <= pool.bottom) return []
  const droppableContainers = args.droppableContainers.filter(c => {
    const to = parseSlotId(String(c.id))
    return to && !('char' in d && to.stageId === d.char.stageId)
  })
  const hits = pointerWithin({ ...args, droppableContainers })
  return hits.length ? hits : rectIntersection({ ...args, droppableContainers })
}

export default function StagesTab(props: TabProps & { problems: Problem[] }) {
  const { period, ownStages, catalog, plan, dispatch, owned, cones, onNext, problems } = props
  const toast = useToast()
  const [draggingTeam, setDraggingTeam] = useState<string | null>(null)
  // Team row picked in the pool: tapping a stage then places the whole team there.
  const [selTeam, setSelTeam] = useState<number | null>(null)
  // Extra picked in the pool: tapping a character on a stage then replaces them there.
  const [pickedExtra, setSelExtra] = useState<string | null>(null)
  // Another plan (a different period, a link) may not have them.
  const selExtra = pickedExtra && plan.teams.slice(teamsIn(plan, period)).flat().includes(pickedExtra) ? pickedExtra : null
  // Stage tapped first: the pool opens as a picker, and tapping a team row places it there.
  const [pickStage, setPickStage] = useState<string | null>(null)
  const [draggingPoolTeam, setDraggingPoolTeam] = useState<number | null>(null)
  const [draggingChar, setDraggingChar] = useState<string | null>(null)
  const [justPlaced, setJustPlaced] = useState<string | null>(null)
  const layout = layoutOf(plan, period)
  const played = useMemo(() => new Set(playedStages(layout.stages, plan.route).map(s => s.id)), [layout, plan.route])
  const status = planStatus(plan, period)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSelTeam(null); setSelExtra(null); setPickStage(null) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Dragging a stage's team onto another stage: swap with the team there, or move it onto an empty stage.
  const doDropTeam = (from: string, to: string) => {
    if (from === to) return
    if (plan.stageTeams[to] != null) {
      dispatch({ type: 'swapTeams', from, to })
      toast(`Swapped the teams of stages ${from} and ${to}`)
      return
    }
    dispatch({ type: 'moveTeam', from, to })
    toast(`Moved stage ${from}'s team to stage ${to}`)
  }

  const nameOf = (id: string) => catalog.get(id)?.name ?? id
  const sayTapCharacter = (id: string) => toast(`Tap the character ${nameOf(id)} should replace`)
  // Puts an extra in for one character on one stage. When that can't be done the extra stays selected, to try another place.
  const standIn = (id: string, to: SlotRef) => {
    const r = canPlaceExtra(plan, period, id, to, catalog)
    if (!r.ok) { toast(r.reason); return }
    const replaced = plan.slots[to.stageId][to.slot]
    setSelExtra(null)
    dispatch({ type: 'placeExtra', charId: id, to })
    toast(replaced ? `${nameOf(id)} stands in for ${nameOf(replaced)} on stage ${to.stageId}` : `${nameOf(id)} joins stage ${to.stageId}`)
  }
  const tapExtra = (id: string) => {
    setSelTeam(null)
    if (selExtra === id) { setSelExtra(null); return }
    setSelExtra(id)
    sayTapCharacter(id)
  }

  // Trades one character between two stages (or moves it into an empty place). Teams stay as they are.
  const doSwap = (from: SlotRef, to: SlotRef) => {
    const r = canSwapSlots(plan, from, to, catalog)
    if (!r.ok) { toast(r.reason); return }
    const nameAt = (at: SlotRef) => { const id = plan.slots[at.stageId][at.slot]; return id && nameOf(id) }
    const [a, b] = [nameAt(from), nameAt(to)]
    dispatch({ type: 'swapSlots', from, to })
    toast(b ? `Swapped ${a} and ${b} on stages ${from.stageId} and ${to.stageId}` : `Moved ${a} from stage ${from.stageId} to stage ${to.stageId}`)
  }

  // Points a stage at a team. Over-use is not blocked: the warning shows on the stages instead.
  const placeFromTeam = (team: number, stageId: string) => {
    setSelTeam(null)
    if (!plan.teams[team]) return
    dispatch({ type: 'placeTeam', team, stageId })
    toast(`Placed ${teamName(plan, team)} on Stage ${stageId}`)
    setJustPlaced(stageId)
    window.setTimeout(() => setJustPlaced(j => (j === stageId ? null : j)), 600)
  }
  const tapTeam = (team: number) => { setSelExtra(null); setSelTeam(t => (t === team ? null : team)) }

  const openPicker = (id: string) => setPickStage(p => (p === id ? null : id))
  const pickTeam = (team: number) => {
    const id = pickStage
    setPickStage(null)
    if (id && plan.stageTeams[id] !== team) placeFromTeam(team, id)
  }
  const selectStage = (id: string) => {
    if (selTeam !== null) { placeFromTeam(selTeam, id); return }
    const stage = layout.stages.find(s => s.id === id)
    // Clicking the route you aren't on switches to it; a stage on your route opens the team picker.
    if (stage?.routeGroup && !played.has(id)) { dispatch({ type: 'setRoute', group: stage.routeGroup, stageId: id }); return }
    if (selExtra) {
      if (plan.stageTeams[id] == null) toast(`Put a team on stage ${id} first`)
      else sayTapCharacter(selExtra)
      return
    }
    openPicker(id)
  }
  const tapSlot = (ref: SlotRef) => {
    if (selTeam !== null) placeFromTeam(selTeam, ref.stageId)
    else if (selExtra) standIn(selExtra, ref)
    else openPicker(ref.stageId)
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor),
  )
  const onDragStart = (e: DragStartEvent) => {
    const d = e.active.data.current as (TeamDrag | PoolTeamDrag | CharDrag | ExtraDrag | undefined)
    setSelExtra(null)
    if (d && 'extra' in d) { setSelTeam(null); setDraggingChar(d.extra); return }
    if (d && 'char' in d) { setSelTeam(null); setDraggingChar(plan.slots[d.char.stageId]?.[d.char.slot] ?? null); return }
    if (d && 'poolTeam' in d) { setSelTeam(null); setDraggingPoolTeam(d.poolTeam); return }
    if (d && 'team' in d) setDraggingTeam(d.team)
  }
  const onDragEnd = (e: DragEndEvent) => {
    setDraggingTeam(null)
    setDraggingPoolTeam(null)
    setDraggingChar(null)
    const raw = e.active.data.current as (TeamDrag | PoolTeamDrag | CharDrag | ExtraDrag | undefined)
    if (!raw || !e.over) return
    const overId = String(e.over.id)
    if ('extra' in raw) {
      const to = parseSlotId(overId)
      if (to) standIn(raw.extra, to)
      return
    }
    if ('char' in raw) {
      const to = parseSlotId(overId)
      if (to) doSwap(raw.char, to)
      return
    }
    if ('poolTeam' in raw) {
      const to = stageOfDrop(overId)
      if (to) placeFromTeam(raw.poolTeam, to)
      return
    }
    if (overId === POOL_DROP) { dispatch({ type: 'clearStage', stageId: raw.team }); return }
    const to = stageOfDrop(overId)
    if (to) doDropTeam(raw.team, to)
  }

  const behavior: ScrollBehavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  const go = (id: string) => document.getElementById(`stage-${id}`)?.scrollIntoView?.({ behavior, block: 'center' })
  /** The first stage with a problem, the played route first. A character on no stage is in the pool, which phones keep closed. */
  const showProblem = () => {
    const at = document.querySelector('.stage:not(.off) .has-problem') ?? document.querySelector('.stage .has-problem')
    if (!at) document.querySelector<HTMLElement>('.pool:not(.open) .drawer-handle')?.click()
    ;(at ?? document.querySelector('.pool .has-problem'))?.scrollIntoView?.({ behavior, block: 'center' })
  }
  const overlayTeam = draggingTeam !== null ? plan.slots[draggingTeam] : draggingPoolTeam !== null ? plan.teams[draggingPoolTeam] : null

  return (
    <DndContext sensors={sensors} accessibility={{ announcements: dragAnnouncements(stageDragNames(plan, catalog)) }} collisionDetection={collision} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => { setDraggingTeam(null); setDraggingPoolTeam(null); setDraggingChar(null) }}>
      <div className="stages-tab">
        <Pool period={period} catalog={catalog} plan={plan} owned={owned} problems={problems}
          selectedTeam={selTeam} onTapTeam={tapTeam} selectedExtra={selExtra} onTapExtra={tapExtra}
          pickFor={pickStage ? { stageId: pickStage, current: plan.stageTeams[pickStage] ?? null } : null}
          onPickTeam={pickTeam} onCancelPick={() => setPickStage(null)} />
        <div className="stages-main">
          <RouteMap stages={layout.stages} played={played} unconfirmed={period.enemyStatsUnconfirmed} onGo={go} />
          <StatusStrip status={status} problemCount={problems.filter(p => p.kind !== 'notOwned').length}
            notOwnedCount={problems.filter(p => p.kind === 'notOwned').length} catalog={catalog} onShowProblem={showProblem}
            onClear={() => { if (confirm('Clear every stage team? Your roster, route and notes stay.')) dispatch({ type: 'clearStages' }) }} />
          {ownStages && <p className="foe-hint">Tap an enemy to change it</p>}
          {sections(layout.stages).map(sec => (
            <section key={sec.title}>
              <h3 className="sec-title">{sec.title}</h3>
              <div className="stage-grid">
                {sec.stages.map(s => (
                  <StageCard key={s.id} stage={s} played={played.has(s.id)} plan={plan} period={period} catalog={catalog} owned={owned} cones={cones}
                    problems={problems} onTapSlot={tapSlot} dispatch={dispatch} onSelectStage={selectStage} ownStages={ownStages} justPlaced={justPlaced === s.id} picking={pickStage === s.id} />
                ))}
              </div>
            </section>
          ))}
          {onNext && (
            <div className="next-row">
              <button type="button" className={`btn ${status.filled === status.total ? 'primary' : ''}`} onClick={onNext}>Next: Overview →</button>
            </div>
          )}
        </div>
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }}>
        {draggingChar ? <Portrait id={draggingChar} char={catalog.get(draggingChar)} size={48} className="drag-overlay" /> : overlayTeam ? (
          <div className="team-overlay">
            {overlayTeam.filter((x): x is string => !!x).map(id => <Portrait key={id} id={id} char={catalog.get(id)} size={44} dimmed={isBanned(problems, id)} />)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
