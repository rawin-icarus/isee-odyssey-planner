import { useDraggable, useDroppable } from '@dnd-kit/core'
import type { Catalog, Period, Stage } from '../../data/types'
import type { Plan, PlanAction } from '../../plan/plan'
import { NOTE_MAX, teamName, teamNote } from '../../plan/plan'
import type { OwnedMap } from '../../plan/storage'
import { isBanned, problemsFor, type Problem } from '../../rules/problems'
import type { SlotRef } from '../../rules/stages'
import Portrait from '../Portrait'
import { slotId, stageDropId, teamDragId, type TeamDrag } from './dnd'
import { eidolonFor, showTrial } from '../eidolon'

interface SlotProps {
  stage: Stage; index: number; charId: string | null; catalog: Catalog; period: Period; plan: Plan; owned: OwnedMap
  problems: Problem[]; onTap: (ref: SlotRef) => void; teamIn?: boolean
}

/** One place in a stage: shows the stage's team member. Clicking only matters while a team is picked in the pool. */
function Slot({ stage, index, charId, catalog, period, plan, owned, problems, onTap, teamIn }: SlotProps) {
  const ref: SlotRef = { stageId: stage.id, slot: index }
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: slotId(ref) })
  const char = charId ? catalog.get(charId) : undefined
  const warning = charId ? problemsFor(problems, charId, stage.id).map(p => p.message).join(' · ') || undefined : undefined
  const name = charId ? (char?.name ?? `Unknown character (id ${charId})`) : null
  const label = `Stage ${stage.id} slot ${index + 1}${name ? `: ${name}` : ', empty'}${warning ? ` · ${warning}` : ''}`
  return (
    <div ref={dropRef} style={teamIn ? ({ '--i': index } as React.CSSProperties) : undefined}
      className={`slot${isOver ? ' over' : ''}${warning ? ' has-warning' : ''}${teamIn && charId ? ' team-in' : ''}`}>
      <div role="img" aria-label={label} title={name ?? undefined} className="slot-inner" onClick={() => onTap(ref)}>
        {charId && (
          <Portrait id={charId} char={char} size={48} aria-hidden="true" role="presentation" warning={warning} dimmed={isBanned(problems, charId)}
            notOwned={problemsFor(problems, charId).some(p => p.kind === 'notOwned')}
            trial={showTrial(period, owned, charId, plan)} friend={plan.friend === charId}
            fortune={period.fortune.includes(charId)} fairwind={period.fairwind.includes(charId)} eidolon={eidolonFor(plan, owned, charId, period)} />
        )}
      </div>
    </div>
  )
}

interface Props {
  stage: Stage; played: boolean; plan: Plan; period: Period; catalog: Catalog; owned: OwnedMap; problems: Problem[]
  onTapSlot: (ref: SlotRef) => void; dispatch: (a: PlanAction) => void
  onSelectStage?: (id: string) => void
  /** A team just landed here (plays the fill-in stagger). */
  justPlaced?: boolean
  /** The pool is open as a picker for this stage. */
  picking?: boolean
}

/** Grip to drag the whole team onto another stage. */
function TeamHandle({ stageId }: { stageId: string }) {
  const data: TeamDrag = { team: stageId }
  const { setNodeRef, attributes, listeners } = useDraggable({ id: teamDragId(stageId), data })
  return (
    <button type="button" ref={setNodeRef} {...attributes} {...listeners} className="team-handle"
      aria-label={`Drag stage ${stageId}'s team to another stage`} title="Drag this team onto another stage: swaps with the team there; moves it onto an empty stage">
      <svg viewBox="0 0 10 16" aria-hidden><circle cx="3" cy="3" r="1.4" /><circle cx="7" cy="3" r="1.4" /><circle cx="3" cy="8" r="1.4" /><circle cx="7" cy="8" r="1.4" /><circle cx="3" cy="13" r="1.4" /><circle cx="7" cy="13" r="1.4" /></svg>
    </button>
  )
}

/** Card icon by stage type: crossed swords (normal wave), horned skull (elite), crown (boss). */
export function StageTypeIcon({ type }: { type: Stage['type'] }) {
  if (type === 'boss') return <svg data-icon="boss" viewBox="0 0 24 24" aria-hidden><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z" /><path d="M5 21h14" /></svg>
  if (type === 'elite') return <svg data-icon="elite" viewBox="0 0 24 24" aria-hidden><path d="M5 3c0 3 1 5 3 6M19 3c0 3-1 5-3 6" /><path d="M12 6a6 6 0 0 0-6 6v3l2 2v3h8v-3l2-2v-3a6 6 0 0 0-6-6z" /><circle cx="9.5" cy="12.5" r="1.3" className="dot" /><circle cx="14.5" cy="12.5" r="1.3" className="dot" /></svg>
  return <svg data-icon="normal" viewBox="0 0 24 24" aria-hidden><path d="M4 4l12 12M14 18l4-4M16 16l4 4M20 4 8 16M6 14l4 4M8 16l-4 4" /></svg>
}

export default function StageCard({ stage, played, plan, period, catalog, owned, problems, onTapSlot, dispatch, onSelectStage, justPlaced = false, picking = false }: Props) {
  const slots = plan.slots[stage.id] ?? []
  const team = plan.stageTeams[stage.id] ?? null
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: stageDropId(stage.id) })
  const enemy = stage.enemy
  return (
    <article ref={dropRef} id={`stage-${stage.id}`} className={`stage card ${stage.type}${played ? '' : ' off'}${isOver ? ' team-over' : ''}${picking ? ' picking' : ''}`} aria-label={`Stage ${stage.id}`}
      onClick={e => { if (onSelectStage && !(e.target as HTMLElement).closest('.slot, input, button, select')) onSelectStage(stage.id) }}>
      <div className="chead">
        <button type="button" className="pick-stage" aria-label={`Select stage ${stage.id}`}
          title="Click to choose a team for this stage" onClick={() => onSelectStage?.(stage.id)}>
          <span className={`foe ${stage.type}`}>{enemy?.icon ? <img src={`/enemies/${enemy.icon}`} alt="" />
            : stage.type === 'normal' ? <img className="emblem" src="/icons/normal-wave.png" alt="" />
            : <StageTypeIcon type={stage.type} />}</span>
          <span className="cname">
            <span className="sn">Stage {stage.id}</span>
            <span className="en">{enemy?.name ?? 'Normal wave'}</span>
          </span>
        </button>
        {stage.routeGroup && (played
          ? <span className="route on">Route ✓</span>
          : <>
              <span className="route">Other route · click to switch</span>
            </>)}
        {team !== null && (
          <span className="team-tools">
            <span className="team-name" title="Change this team on the Roster tab">{teamName(plan, team)}</span>
            <TeamHandle stageId={stage.id} />
            <button type="button" className="stage-clear" aria-label={`Clear stage ${stage.id}`} title="Take this team off the stage"
              onClick={() => dispatch({ type: 'clearStage', stageId: stage.id })}>×</button>
          </span>
        )}
        <span className={`tag ${stage.type}`}>{stage.type[0].toUpperCase() + stage.type.slice(1)}</span>
        {enemy?.weaknesses && enemy.weaknesses.length > 0 && (
          <div className="wk" aria-label={`Weak to ${enemy.weaknesses.join(', ')}`}>
            {enemy.weaknesses.map(e => <img key={e} src={`/icons/elements/${e}.png`} alt="" title={e} />)}
          </div>
        )}
      </div>
      <div className="slots">
        {Array.from({ length: stage.slots }, (_, i) => (
          <Slot key={i} stage={stage} index={i} charId={slots[i] ?? null} catalog={catalog} period={period} plan={plan} owned={owned}
            problems={problems} onTap={onTapSlot} teamIn={justPlaced} />
        ))}
        <div className="stage-notes">
          {team !== null && teamNote(plan, team).trim() && (
            <div className="stage-team-note" title="Team note: edit it on the Roster tab"><span className="tag">Team</span><span>{teamNote(plan, team).trim()}</span></div>
          )}
          <input className="note" aria-label={`Note for stage ${stage.id}`} placeholder="add a note…" maxLength={NOTE_MAX}
            value={plan.notes[stage.id] ?? ''} onChange={e => dispatch({ type: 'setNote', stageId: stage.id, text: e.target.value })} />
        </div>
      </div>
    </article>
  )
}
