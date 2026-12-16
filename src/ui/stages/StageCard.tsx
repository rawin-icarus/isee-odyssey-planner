import { useDraggable, useDroppable } from '@dnd-kit/core'
import type { Catalog, Period, Stage } from '../../data/types'
import type { Plan, PlanAction } from '../../plan/plan'
import { NOTE_MAX } from '../../plan/plan'
import type { OwnedMap } from '../../plan/storage'
import { problemsFor, type Problem } from '../../rules/problems'
import type { SlotRef } from '../../rules/stages'
import Portrait from '../Portrait'
import { StageGlyph } from './RouteMap'
import { slotId, type DragData } from './dnd'

interface SlotProps {
  stage: Stage; index: number; charId: string | null; catalog: Catalog; period: Period; plan: Plan; owned: OwnedMap
  problems: Problem[]; selected: boolean; rejected: boolean; onTap: (ref: SlotRef) => void
}

function Slot({ stage, index, charId, catalog, period, plan, owned, problems, selected, rejected, onTap }: SlotProps) {
  const ref: SlotRef = { stageId: stage.id, slot: index }
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: slotId(ref) })
  const data: DragData | undefined = charId ? { charId, from: ref } : undefined
  const { setNodeRef: dragRef, attributes, listeners, isDragging } = useDraggable({ id: `drag-${slotId(ref)}`, data, disabled: !charId })
  const char = charId ? catalog.get(charId) : undefined
  const warning = charId ? problemsFor(problems, charId, stage.id).map(p => p.message).join(' · ') || undefined : undefined
  const name = charId ? (char?.name ?? `Unknown character (id ${charId})`) : null
  const label = `Stage ${stage.id} slot ${index + 1}${name ? `: ${name}` : ', empty'}${warning ? ` · ${warning}` : ''}`
  return (
    <div ref={dropRef} className={`slot${isOver ? ' over' : ''}${selected ? ' selected' : ''}${rejected ? ' reject' : ''}${warning ? ' has-warning' : ''}`}>
      <div ref={dragRef} {...(charId ? attributes : {})} {...(charId ? listeners : {})}
        role="button" tabIndex={0} aria-label={label}
        className={`slot-inner${isDragging ? ' dragging' : ''}`}
        onClick={() => onTap(ref)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onTap(ref) } }}>
        {charId && (
          <Portrait id={charId} char={char} size={48} aria-hidden="true" role="presentation" warning={warning}
            notOwned={problemsFor(problems, charId).some(p => p.kind === 'notOwned')}
            trial={period.trials.includes(charId)} friend={plan.friend === charId}
            fortune={period.fortune.includes(charId)} fairwind={period.fairwind.includes(charId)} eidolon={owned[charId]} />
        )}
      </div>
    </div>
  )
}

interface Props {
  stage: Stage; played: boolean; plan: Plan; period: Period; catalog: Catalog; owned: OwnedMap; problems: Problem[]
  selected: SlotRef | null; rejected?: SlotRef | null; onTapSlot: (ref: SlotRef) => void; dispatch: (a: PlanAction) => void
}

export default function StageCard({ stage, played, plan, period, catalog, owned, problems, selected, rejected = null, onTapSlot, dispatch }: Props) {
  const slots = plan.slots[stage.id] ?? []
  const enemy = stage.enemy
  return (
    <article id={`stage-${stage.id}`} className={`stage card ${stage.type}${played ? '' : ' off'}`} aria-label={`Stage ${stage.id}`}>
      <div className="chead">
        <div className={`foe ${stage.type}`}>{enemy?.icon ? <img src={`/enemies/${enemy.icon}`} alt="" /> : <StageGlyph type={stage.type} />}</div>
        <div className="cname">
          <div className="sn">Stage {stage.id}</div>
          <div className="en">{enemy?.name ?? 'Normal wave'}</div>
        </div>
        {stage.routeGroup && (played
          ? <span className="route on">Route ✓</span>
          : <>
              <span className="route">Other route (draft)</span>
              <button type="button" className="btn small" onClick={() => dispatch({ type: 'setRoute', group: stage.routeGroup!, stageId: stage.id })}>Use this route</button>
            </>)}
        <span className={`tag ${stage.type}`}>{stage.type}</span>
        {enemy?.weaknesses && enemy.weaknesses.length > 0 && (
          <div className="wk" aria-label={`Weak to ${enemy.weaknesses.join(', ')}`}>
            {enemy.weaknesses.map(e => <img key={e} src={`/icons/elements/${e}.png`} alt="" title={e} />)}
          </div>
        )}
      </div>
      <div className="slots">
        {Array.from({ length: stage.slots }, (_, i) => (
          <Slot key={i} stage={stage} index={i} charId={slots[i] ?? null} catalog={catalog} period={period} plan={plan} owned={owned}
            problems={problems} selected={selected?.stageId === stage.id && selected.slot === i}
            rejected={rejected?.stageId === stage.id && rejected.slot === i} onTap={onTapSlot} />
        ))}
        <input className="note" aria-label={`Note for stage ${stage.id}`} placeholder="add a note…" maxLength={NOTE_MAX}
          value={plan.notes[stage.id] ?? ''} onChange={e => dispatch({ type: 'setNote', stageId: stage.id, text: e.target.value })} />
      </div>
    </article>
  )
}
