import { useDraggable, useDroppable } from '@dnd-kit/core'
import type { Catalog, Period, Stage } from '../../data/types'
import type { Plan, PlanAction } from '../../plan/plan'
import { NOTE_MAX, teamName, teamNote } from '../../plan/plan'
import type { ConeMap } from '../../plan/cones'
import type { OwnedMap } from '../../plan/storage'
import { hasProblem, isBanned, problemsFor, type Problem } from '../../rules/problems'
import type { SlotRef } from '../../rules/stages'
import Portrait from '../Portrait'
import { charDragId, slotId, stageDropId, teamDragId, type CharDrag, type TeamDrag } from './dnd'
import { coneLabel } from '../ConeBadge'
import { coneFor, eidolonFor, showTrial } from '../eidolon'
import { EnemyIcon, useEnemyCard } from '../EnemyCard'
import EnemyPicker from './EnemyPicker'

interface SlotProps {
  stage: Stage; index: number; charId: string | null; catalog: Catalog; period: Period; plan: Plan; owned: OwnedMap; cones: ConeMap
  problems: Problem[]; onTap: (ref: SlotRef) => void; teamIn?: boolean
  /** The team's own character for this place (or null), when this stage has someone else here. */
  replaces?: string | null
}

/** One place in a stage. Drag its character onto another stage's character to trade them; a tap goes to the team picker. */
function Slot({ stage, index, charId, catalog, period, plan, owned, cones, problems, onTap, teamIn, replaces }: SlotProps) {
  const ref: SlotRef = { stageId: stage.id, slot: index }
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: slotId(ref) })
  const data: CharDrag = { char: ref }
  const { setNodeRef: dragRef, attributes, listeners, isDragging } = useDraggable({ id: charDragId(ref), data, disabled: !charId, attributes: { role: 'img' } })
  // A finger swiping over a portrait scrolls the page; hold, then drag, to lift it (the touch sensor).
  const grab = listeners && { ...listeners, onPointerDown: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') listeners.onPointerDown?.(e) } }
  const char = charId ? catalog.get(charId) : undefined
  const warning = charId ? problemsFor(problems, charId).map(p => p.message).join(' · ') || undefined : undefined
  const name = charId ? (char?.name ?? `Unknown character (id ${charId})`) : null
  const swapped = replaces !== undefined
  const inFor = replaces ? ` · in for ${catalog.get(replaces)?.name ?? replaces} on this stage` : ''
  const cone = charId ? coneFor(plan, owned, cones, charId, period) : undefined
  const coneText = cone && coneLabel(cone) ? ` · ${coneLabel(cone)}` : ''
  const label = `Stage ${stage.id} slot ${index + 1}${name ? `: ${name}` : ', empty'}${coneText}${inFor}${warning ? ` · ${warning}` : ''}`
  return (
    <div ref={dropRef} style={teamIn ? ({ '--i': index } as React.CSSProperties) : undefined}
      className={`slot${isOver ? ' over' : ''}${charId && hasProblem(problems, charId) ? ' has-problem' : ''}${swapped ? ' swapped' : ''}${teamIn && charId ? ' team-in' : ''}`}>
      <div ref={dragRef} {...(charId ? { ...attributes, ...grab } : {})} role="img" aria-label={label}
        title={name ? `${name}${coneText}${inFor}` : undefined} className={`slot-inner${charId ? ' movable' : ''}${isDragging ? ' dragging' : ''}`} onClick={() => onTap(ref)}>
        {charId && (
          <Portrait id={charId} char={char} size={48} aria-hidden="true" role="presentation" warning={warning} dimmed={isBanned(problems, charId)}
            notOwned={problemsFor(problems, charId).some(p => p.kind === 'notOwned')}
            trial={showTrial(period, owned, charId, plan)} friend={plan.friend === charId}
            fortune={period.fortune.includes(charId)} fairwind={period.fairwind.includes(charId)} eidolon={eidolonFor(plan, owned, charId, period)} cone={cone} />
        )}
      </div>
    </div>
  )
}

interface Props {
  stage: Stage; played: boolean; plan: Plan; period: Period; catalog: Catalog; owned: OwnedMap; cones?: ConeMap; problems: Problem[]
  onTapSlot: (ref: SlotRef) => void; dispatch: (a: PlanAction) => void
  onSelectStage: (id: string) => void
  /** Custom only: the period's own stages. Given = the enemy can be changed. */
  ownStages?: Stage[]
  /** A team just landed here (plays the fill-in stagger). */
  justPlaced: boolean
  /** The pool is open as a picker for this stage. */
  picking: boolean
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

export default function StageCard({ stage, played, plan, period, catalog, owned, cones = {}, problems, onTapSlot, dispatch, onSelectStage, ownStages, justPlaced, picking }: Props) {
  const slots = plan.slots[stage.id] ?? []
  const team = plan.stageTeams[stage.id] ?? null
  const box = team === null ? undefined : plan.teams[team]
  const edited = !!plan.stageSwaps?.[stage.id]?.length
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: stageDropId(stage.id) })
  const enemy = stage.enemy
  const { anchor, card } = useEnemyCard(stage, period.enemyStatsUnconfirmed, !!ownStages)
  const picture = <span {...anchor} title="" className={`foe ${stage.type}`}><EnemyIcon stage={stage} /></span>
  return (
    <article ref={dropRef} id={`stage-${stage.id}`} className={`stage card ${stage.type}${played ? '' : ' off'}${isOver ? ' team-over' : ''}${picking ? ' picking' : ''}`} aria-label={`Stage ${stage.id}`}
      onClick={e => { if (!(e.target as HTMLElement).closest('.slot, input, button, select')) onSelectStage(stage.id) }}>
      <div className="chead">
        {ownStages && (
          <EnemyPicker stage={stage} ownStages={ownStages} value={plan.enemies?.[stage.id]}
            onChange={e => dispatch({ type: 'setEnemy', stageId: stage.id, enemy: e })}>{picture}</EnemyPicker>
        )}
        <button type="button" className="pick-stage" aria-label={`Select stage ${stage.id}`}
          title="Click to choose a team for this stage" onClick={() => onSelectStage(stage.id)}>
          {!ownStages && picture}
          <span className="cname">
            <span className="sn">Stage {stage.id}</span>
            <span className="en">{enemy?.name ?? 'Normal wave'}</span>
          </span>
        </button>
        {card}
        {stage.routeGroup && (played
          ? <span className="route on">Route ✓</span>
          : <span className="route">Other route · click to switch</span>)}
        {team !== null && (
          <span className="team-tools">
            <span className="team-label">
              <span className="team-name" title="Change this team on the Roster tab">{teamName(plan, team)}</span>
              {edited && <span className="team-edited">
                <span className="edited">edited</span>
                <button type="button" className="stage-reset" aria-label={`Reset stage ${stage.id} to ${teamName(plan, team)}`} title="Undo the swaps on this stage only"
                  onClick={() => dispatch({ type: 'resetStage', stageId: stage.id })}>Reset</button>
              </span>}
            </span>
            <TeamHandle stageId={stage.id} />
            <button type="button" className="stage-clear" aria-label={`Clear stage ${stage.id}`} title="Take this team off the stage"
              onClick={() => dispatch({ type: 'clearStage', stageId: stage.id })}>×</button>
          </span>
        )}
        {(stage.type !== 'normal' || enemy) && <span className={`tag ${stage.type}`}>{stage.type[0].toUpperCase() + stage.type.slice(1)}</span>}
        {enemy?.weaknesses && enemy.weaknesses.length > 0 && (
          <div className="wk" aria-label={`Weak to ${enemy.weaknesses.join(', ')}`}>
            {enemy.weaknesses.map(e => <img key={e} src={`/icons/elements/${e}.png`} alt="" title={e} />)}
          </div>
        )}
      </div>
      <div className="slots">
        {Array.from({ length: stage.slots }, (_, i) => (
          <Slot key={i} stage={stage} index={i} charId={slots[i] ?? null} catalog={catalog} period={period} plan={plan} owned={owned} cones={cones}
            problems={problems} onTap={onTapSlot} teamIn={justPlaced}
            replaces={edited && (slots[i] ?? null) !== (box?.[i] ?? null) ? box?.[i] ?? null : undefined} />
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
