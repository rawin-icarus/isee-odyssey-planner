import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useState } from 'react'
import type { Catalog, Character, Period } from '../../data/types'
import type { Plan } from '../../plan/plan'
import type { OwnedMap } from '../../plan/storage'
import { problemsFor, type Problem } from '../../rules/problems'
import { rosterMembers } from '../../rules/roster'
import { usesLeft } from '../../rules/stages'
import Filters, { applyFilter, noFilter } from '../Filters'
import Portrait, { portraitLabel } from '../Portrait'
import { POOL_DROP, poolDragId, type DragData } from './dnd'

interface ItemProps {
  id: string; char: Character | undefined; period: Period; plan: Plan; owned: OwnedMap
  problems: Problem[]; selected: boolean; onTap: (id: string) => void
}

function PoolItem({ id, char, period, plan, owned, problems, selected, onTap }: ItemProps) {
  const data: DragData = { charId: id }
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: poolDragId(id), data })
  const left = usesLeft(plan, period, id)
  const warning = problemsFor(problems, id).map(p => p.message).join(' · ') || undefined
  return (
    <div ref={setNodeRef} {...attributes} {...listeners}
      role="button" aria-pressed={selected}
      aria-label={portraitLabel(id, char, [`${left} uses left`, warning])}
      className={`pool-item${isDragging ? ' dragging' : ''}`}
      onClick={() => onTap(id)}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onTap(id) } }}>
      <Portrait id={id} char={char} size={48} aria-hidden="true" role="presentation"
        usesLeft={left} dimmed={left <= 0} selected={selected} warning={warning}
        notOwned={problemsFor(problems, id).some(p => p.kind === 'notOwned')}
        trial={period.trials.includes(id)} friend={plan.friend === id}
        fortune={period.fortune.includes(id)} fairwind={period.fairwind.includes(id)} eidolon={owned[id]} />
    </div>
  )
}

interface Props {
  period: Period; catalog: Catalog; plan: Plan; owned: OwnedMap; problems: Problem[]
  selectedId: string | null; movingFromSlot: boolean
  onTap: (id: string) => void; onClearSelected: () => void
}

export default function Pool({ period, catalog, plan, owned, problems, selectedId, movingFromSlot, onTap, onClearSelected }: Props) {
  const [filter, setFilter] = useState(noFilter)
  const [open, setOpen] = useState(false)
  const { setNodeRef, isOver } = useDroppable({ id: POOL_DROP })
  const members = rosterMembers(plan)
  const known = members.map(id => catalog.get(id)).filter((c): c is Character => !!c)
  const shown = new Set(applyFilter(known, filter).map(c => c.id))
  const ids = members.filter(id => !catalog.has(id) || shown.has(id))

  return (
    <section ref={setNodeRef} aria-label="Roster pool" className={`pool card${open ? ' open' : ''}${isOver ? ' over' : ''}`}>
      <button type="button" className="drawer-handle" onClick={() => setOpen(o => !o)}>Roster {open ? '▼' : '▲'}</button>
      <div className="pool-body">
        {movingFromSlot
          ? <button type="button" className="btn remove-target" onClick={onClearSelected}>Remove from stage</button>
          : <Filters value={filter} onChange={setFilter} placeholder="Search your roster…" />}
        {members.length === 0 && <p className="muted">Your roster is empty. Pick characters on the Roster tab first.</p>}
        <div className="pool-grid">
          {ids.map(id => (
            <PoolItem key={id} id={id} char={catalog.get(id)} period={period} plan={plan} owned={owned}
              problems={problems} selected={selectedId === id && !movingFromSlot} onTap={onTap} />
          ))}
        </div>
        <div className="legend">
          <span><i className="lg fortune">▲</i>Fortune (buffed)</span>
          <span><i className="lg fairwind">▲</i>Fairwind (ignores ban)</span>
          <span>Number = uses left · T trial · F friend</span>
        </div>
      </div>
    </section>
  )
}
