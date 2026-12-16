import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { useEffect, useMemo, useState } from 'react'
import type { Stage } from '../../data/types'
import { findProblems, type Problem } from '../../rules/problems'
import { layoutOf } from '../../rules/roster'
import { canPlace, dropTeam, placeTeamPartial, planStatus, playedStages, type SlotRef } from '../../rules/stages'
import Portrait from '../Portrait'
import type { TabProps } from '../RosterTab'
import { useToast } from '../Toast'
import Pool from './Pool'
import RouteMap from './RouteMap'
import StageCard from './StageCard'
import StatusStrip from './StatusStrip'
import { POOL_DROP, parseSlotId, stageOfDrop, type DragData, type PoolTeamDrag, type TeamDrag } from './dnd'

type Selection = { charId: string } | null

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

export default function StagesTab(props: TabProps & { problems?: Problem[] }) {
  const { period, catalog, plan, dispatch, owned, onNext } = props
  const toast = useToast()
  const [sel, setSel] = useState<Selection>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const [rejected, setRejected] = useState<SlotRef | null>(null)
  // Stage picked by clicking its card: tapping a character then fills its next empty slot.
  const [active, setActive] = useState<string | null>(null)
  const [draggingTeam, setDraggingTeam] = useState<string | null>(null)
  // Team row picked in the pool: tapping a stage then places the whole team there.
  const [selTeam, setSelTeam] = useState<number | null>(null)
  const [draggingPoolTeam, setDraggingPoolTeam] = useState<number | null>(null)
  const [gaps, setGaps] = useState<{ stageId: string; slots: number[] } | null>(null)
  const [justPlaced, setJustPlaced] = useState<string | null>(null)
  const layout = layoutOf(plan, period)
  const played = useMemo(() => new Set(playedStages(layout.stages, plan.route).map(s => s.id)), [layout, plan.route])
  const problems = useMemo(() => props.problems ?? findProblems(plan, period, catalog), [props.problems, plan, period, catalog])
  const status = planStatus(plan, period)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSel(null); setActive(null); setSelTeam(null) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const tryPlace = (target: SlotRef, charId: string, from?: SlotRef): boolean => {
    if (from && from.stageId === target.stageId && from.slot === target.slot) return false
    const r = canPlace(plan, period, catalog, target, charId, from)
    if (!r.ok) {
      toast(r.reason)
      setRejected(target)
      window.setTimeout(() => setRejected(cur => (cur === target ? null : cur)), 400)
      return false
    }
    dispatch({ type: 'place', stageId: target.stageId, slot: target.slot, charId, from })
    return true
  }

  // Dropping a team: copy it, or move it when someone has no use left for a copy.
  const doDropTeam = (from: string, to: string) => {
    if (from === to) return
    const r = dropTeam(plan, period, catalog, from, to)
    if (!r.ok) {
      toast(r.charId ? `${catalog.get(r.charId)?.name ?? r.charId}: ${r.reason}` : r.reason)
      return
    }
    if (r.kind === 'swap') { dispatch({ type: 'swapTeams', from, to }); toast(`Swapped the teams of stages ${from} and ${to}`); return }
    dispatch({ type: r.kind === 'move' ? 'moveTeam' : 'copyTeam', from, to })
    toast(r.kind === 'move' ? `Moved stage ${from}'s team to stage ${to} (no uses left to copy)` : `Copied stage ${from}'s team to stage ${to}`)
  }

  // Places a team box on a stage: who is used up is skipped, their slot outlined, and named in the toast.
  const placeFromTeam = (team: number, stageId: string) => {
    setSelTeam(null)
    const box = plan.teams[team]
    if (!box) return
    const r = placeTeamPartial(plan, period, catalog, box, stageId)
    if (!r.ok) { toast(r.reason); return }
    dispatch({ type: 'placeTeam', team, stageId })
    const skipped = r.skipped.map(x => `${catalog.get(x.charId)?.name ?? x.charId}: ${x.reason}`)
    toast([`Placed Team ${team + 1} on Stage ${stageId}`, ...skipped].join(' · '))
    const slots = r.skipped.map(x => box.indexOf(x.charId))
    setGaps(slots.length ? { stageId, slots } : null)
    setJustPlaced(stageId)
    window.setTimeout(() => setGaps(g => (g?.stageId === stageId ? null : g)), 1400)
    window.setTimeout(() => setJustPlaced(j => (j === stageId ? null : j)), 600)
  }
  const tapTeam = (team: number) => { setSel(null); setActive(null); setSelTeam(t => (t === team ? null : team)) }

  const emptySlots = (s: Stage) => Array.from({ length: s.slots }, (_, i) => i).filter(i => !plan.slots[s.id]?.[i])
  const fillActive = (stageId: string, charId: string) => {
    const stage = layout.stages.find(s => s.id === stageId)
    if (!stage) { setActive(null); return }
    const empty = emptySlots(stage)
    if (empty.length === 0) { toast(`Stage ${stageId} is full`); return }
    if (!tryPlace({ stageId, slot: empty[0] }, charId)) return
    if (empty.length > 1) return
    // That filled it: hand the highlight to the next stage on the route that still has room.
    const after = layout.stages.slice(layout.stages.indexOf(stage) + 1)
    setActive(after.find(s => played.has(s.id) && emptySlots(s).length > 0)?.id ?? null)
  }
  const selectStage = (id: string) => {
    if (selTeam !== null) { placeFromTeam(selTeam, id); return }
    setSel(null)
    const stage = layout.stages.find(s => s.id === id)
    // Clicking the route you aren't on switches to it (and selects it, ready to fill).
    if (stage?.routeGroup && !played.has(id)) {
      dispatch({ type: 'setRoute', group: stage.routeGroup, stageId: id })
      setActive(id)
      return
    }
    setActive(a => (a === id ? null : id))
  }

  const tapPool = (id: string) => {
    setSelTeam(null)
    if (active) { setSel(null); fillActive(active, id); return }
    setSel(s => (s?.charId === id ? null : { charId: id }))
  }
  // A picked character goes into the clicked slot; otherwise clicking a placed character takes it out.
  // (Moving between slots is done by dragging.)
  const tapSlot = (ref: SlotRef) => {
    if (selTeam !== null) { placeFromTeam(selTeam, ref.stageId); return }
    if (sel) { tryPlace(ref, sel.charId); setSel(null); return }
    if (plan.slots[ref.stageId]?.[ref.slot]) dispatch({ type: 'clear', stageId: ref.stageId, slot: ref.slot })
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor),
  )
  const onDragStart = (e: DragStartEvent) => {
    setSel(null)
    const d = e.active.data.current as (DragData | TeamDrag | PoolTeamDrag | undefined)
    if (d && 'poolTeam' in d) { setSelTeam(null); setDraggingPoolTeam(d.poolTeam); return }
    if (d && 'team' in d) { setDraggingTeam(d.team); return }
    setDragging(d?.charId ?? null)
  }
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null)
    setDraggingTeam(null)
    setDraggingPoolTeam(null)
    const raw = e.active.data.current as (DragData | TeamDrag | PoolTeamDrag | undefined)
    if (raw && 'poolTeam' in raw) {
      const to = e.over ? stageOfDrop(String(e.over.id)) : null
      if (to) placeFromTeam(raw.poolTeam, to)
      return
    }
    if (raw && 'team' in raw) {
      const to = e.over ? stageOfDrop(String(e.over.id)) : null
      if (to) doDropTeam(raw.team, to)
      return
    }
    const data = raw
    if (!data || !e.over) return
    if (!parseSlotId(String(e.over.id)) && e.over.id !== POOL_DROP) return
    if (e.over.id === POOL_DROP) {
      if (data.from) dispatch({ type: 'clear', stageId: data.from.stageId, slot: data.from.slot })
      return
    }
    const target = parseSlotId(String(e.over.id))
    if (target) tryPlace(target, data.charId, data.from)
  }

  const behavior: ScrollBehavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  const go = (id: string) => document.getElementById(`stage-${id}`)?.scrollIntoView?.({ behavior, block: 'center' })
  const showProblem = () => document.querySelector('.has-warning, .pool-item [aria-label*="·"] .b-w')
    ?.closest('.slot, .pool-item')?.scrollIntoView?.({ behavior, block: 'center' })

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => { setDragging(null); setDraggingTeam(null); setDraggingPoolTeam(null) }}>
      <div className="stages-tab">
        <Pool period={period} catalog={catalog} plan={plan} owned={owned} problems={problems}
          selectedId={sel?.charId ?? null} onTap={tapPool} selectedTeam={selTeam} onTapTeam={tapTeam} />
        <div className="stages-main">
          <RouteMap stages={layout.stages} played={played} onGo={go} />
          <StatusStrip status={status} problemCount={problems.filter(p => p.kind !== 'notOwned').length}
            notOwnedCount={problems.filter(p => p.kind === 'notOwned').length} catalog={catalog} onShowProblem={showProblem}
            onClear={() => { if (confirm('Clear every stage team? Your roster, route and notes stay.')) { dispatch({ type: 'clearStages' }); setActive(null); setSel(null) } }} />
          {sections(layout.stages).map(sec => (
            <section key={sec.title}>
              <h3 className="sec-title">{sec.title}</h3>
              <div className="stage-grid">
                {sec.stages.map(s => (
                  <StageCard key={s.id} stage={s} played={played.has(s.id)} plan={plan} period={period} catalog={catalog} owned={owned}
                    problems={problems} selected={null} rejected={rejected} onTapSlot={tapSlot} dispatch={dispatch}
                    active={active === s.id} onSelectStage={selectStage}
                    gaps={gaps?.stageId === s.id ? gaps.slots : undefined} justPlaced={justPlaced === s.id} />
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
        {dragging ? <Portrait id={dragging} char={catalog.get(dragging)} size={48} className="drag-overlay" />
          : draggingTeam ? (
            <div className="team-overlay">
              {(plan.slots[draggingTeam] ?? []).filter((x): x is string => !!x).map(id => <Portrait key={id} id={id} char={catalog.get(id)} size={44} />)}
            </div>
          ) : draggingPoolTeam !== null ? (
            <div className="team-overlay">
              {(plan.teams[draggingPoolTeam] ?? []).filter((x): x is string => !!x).map(id => <Portrait key={id} id={id} char={catalog.get(id)} size={44} />)}
            </div>
          ) : null}
      </DragOverlay>
    </DndContext>
  )
}
