import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { useEffect, useMemo, useState } from 'react'
import type { Stage } from '../../data/types'
import { findProblems, isBanned, type Problem } from '../../rules/problems'
import { layoutOf } from '../../rules/roster'
import { planStatus, playedStages, type SlotRef } from '../../rules/stages'
import Portrait from '../Portrait'
import type { TabProps } from '../RosterTab'
import { useToast } from '../Toast'
import Pool from './Pool'
import RouteMap from './RouteMap'
import StageCard from './StageCard'
import StatusStrip from './StatusStrip'
import { teamName } from '../../plan/plan'
import { POOL_DROP, stageOfDrop, type PoolTeamDrag, type TeamDrag } from './dnd'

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
  const [draggingTeam, setDraggingTeam] = useState<string | null>(null)
  // Team row picked in the pool: tapping a stage then places the whole team there.
  const [selTeam, setSelTeam] = useState<number | null>(null)
  // Stage tapped first: the pool opens as a picker, and tapping a team row places it there.
  const [pickStage, setPickStage] = useState<string | null>(null)
  const [draggingPoolTeam, setDraggingPoolTeam] = useState<number | null>(null)
  const [justPlaced, setJustPlaced] = useState<string | null>(null)
  const layout = layoutOf(plan, period)
  const played = useMemo(() => new Set(playedStages(layout.stages, plan.route).map(s => s.id)), [layout, plan.route])
  const problems = useMemo(() => props.problems ?? findProblems(plan, period, catalog), [props.problems, plan, period, catalog])
  const status = planStatus(plan, period)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSelTeam(null); setPickStage(null) } }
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

  // Points a stage at a team. Over-use is not blocked: the warning shows on the stages instead.
  const placeFromTeam = (team: number, stageId: string) => {
    setSelTeam(null)
    if (!plan.teams[team]) return
    dispatch({ type: 'placeTeam', team, stageId })
    toast(`Placed ${teamName(plan, team)} on Stage ${stageId}`)
    setJustPlaced(stageId)
    window.setTimeout(() => setJustPlaced(j => (j === stageId ? null : j)), 600)
  }
  const tapTeam = (team: number) => setSelTeam(t => (t === team ? null : team))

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
    openPicker(id)
  }
  const tapSlot = (ref: SlotRef) => { if (selTeam !== null) placeFromTeam(selTeam, ref.stageId); else openPicker(ref.stageId) }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor),
  )
  const onDragStart = (e: DragStartEvent) => {
    const d = e.active.data.current as (TeamDrag | PoolTeamDrag | undefined)
    if (d && 'poolTeam' in d) { setSelTeam(null); setDraggingPoolTeam(d.poolTeam); return }
    if (d && 'team' in d) setDraggingTeam(d.team)
  }
  const onDragEnd = (e: DragEndEvent) => {
    setDraggingTeam(null)
    setDraggingPoolTeam(null)
    const raw = e.active.data.current as (TeamDrag | PoolTeamDrag | undefined)
    if (!raw || !e.over) return
    const overId = String(e.over.id)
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
  const showProblem = () => document.querySelector('.has-warning, .pool-item [aria-label*="·"] .b-w')
    ?.closest('.slot, .pool-item')?.scrollIntoView?.({ behavior, block: 'center' })
  const overlayTeam = draggingTeam !== null ? plan.slots[draggingTeam] : draggingPoolTeam !== null ? plan.teams[draggingPoolTeam] : null

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => { setDraggingTeam(null); setDraggingPoolTeam(null) }}>
      <div className="stages-tab">
        <Pool period={period} catalog={catalog} plan={plan} owned={owned} problems={problems}
          selectedTeam={selTeam} onTapTeam={tapTeam}
          pickFor={pickStage ? { stageId: pickStage, current: plan.stageTeams[pickStage] ?? null } : null}
          onPickTeam={pickTeam} onCancelPick={() => setPickStage(null)} />
        <div className="stages-main">
          <RouteMap stages={layout.stages} played={played} unconfirmed={period.enemyStatsUnconfirmed} onGo={go} />
          <StatusStrip status={status} problemCount={problems.filter(p => p.kind !== 'notOwned').length}
            notOwnedCount={problems.filter(p => p.kind === 'notOwned').length} catalog={catalog} onShowProblem={showProblem}
            onClear={() => { if (confirm('Clear every stage team? Your roster, route and notes stay.')) dispatch({ type: 'clearStages' }) }} />
          {sections(layout.stages).map(sec => (
            <section key={sec.title}>
              <h3 className="sec-title">{sec.title}</h3>
              <div className="stage-grid">
                {sec.stages.map(s => (
                  <StageCard key={s.id} stage={s} played={played.has(s.id)} plan={plan} period={period} catalog={catalog} owned={owned}
                    problems={problems} onTapSlot={tapSlot} dispatch={dispatch} onSelectStage={selectStage} justPlaced={justPlaced === s.id} picking={pickStage === s.id} />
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
        {overlayTeam ? (
          <div className="team-overlay">
            {overlayTeam.filter((x): x is string => !!x).map(id => <Portrait key={id} id={id} char={catalog.get(id)} size={44} dimmed={isBanned(problems, id)} />)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
