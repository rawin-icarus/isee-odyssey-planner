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
import { POOL_DROP, poolDragId, poolTeamDragId, type DragData, type PoolTeamDrag } from './dnd'
import { eidolonFor, showTrial } from '../eidolon'

interface ItemProps {
  id: string; char: Character | undefined; period: Period; plan: Plan; owned: OwnedMap
  problems: Problem[]; selected: boolean; onTap: (id: string) => void; faded?: boolean
}

function PoolItem({ id, char, period, plan, owned, problems, selected, onTap, faded }: ItemProps) {
  const data: DragData = { charId: id }
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: poolDragId(id), data })
  const left = usesLeft(plan, period, id)
  const warning = problemsFor(problems, id).map(p => p.message).join(' · ') || undefined
  return (
    <div ref={setNodeRef} {...attributes} {...listeners}
      role="button" aria-pressed={selected}
      aria-label={portraitLabel(id, char, [`${left} uses left`, warning])}
      className={`pool-item${isDragging ? ' dragging' : ''}${faded ? ' faded' : ''}`}
      onClick={() => onTap(id)}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onTap(id) } }}>
      <Portrait id={id} char={char} size={48} aria-hidden="true" role="presentation"
        usesLeft={left} usedUp={left <= 0} selected={selected} warning={warning}
        notOwned={problemsFor(problems, id).some(p => p.kind === 'notOwned')}
        trial={showTrial(period, owned, id)} friend={plan.friend === id}
        fortune={period.fortune.includes(id)} fairwind={period.fairwind.includes(id)} eidolon={eidolonFor(plan, owned, id)} />
    </div>
  )
}

interface Props {
  period: Period; catalog: Catalog; plan: Plan; owned: OwnedMap; problems: Problem[]
  selectedId: string | null
  onTap: (id: string) => void
  selectedTeam?: number | null
  onTapTeam?: (team: number) => void
}

/** Grip that places the whole team: drag it onto a stage, or tap it and then tap a stage. */
function TeamGrip({ team, selected, onTap }: { team: number; selected: boolean; onTap: (team: number) => void }) {
  const data: PoolTeamDrag = { poolTeam: team }
  const { setNodeRef, attributes, listeners } = useDraggable({ id: poolTeamDragId(team), data })
  return (
    <button type="button" ref={setNodeRef} {...attributes} {...listeners} className="team-handle" aria-pressed={selected}
      aria-label={`Place team ${team + 1}`} title="Drag onto a stage, or tap then tap a stage" onClick={() => onTap(team)}>
      <svg viewBox="0 0 10 16" aria-hidden><circle cx="3" cy="3" r="1.4" /><circle cx="7" cy="3" r="1.4" /><circle cx="3" cy="8" r="1.4" /><circle cx="7" cy="8" r="1.4" /><circle cx="3" cy="13" r="1.4" /><circle cx="7" cy="13" r="1.4" /></svg>
    </button>
  )
}

export default function Pool({ period, catalog, plan, owned, problems, selectedId, onTap, selectedTeam = null, onTapTeam = () => {} }: Props) {
  const [filter, setFilter] = useState(noFilter)
  const [open, setOpen] = useState(false)
  const { setNodeRef, isOver } = useDroppable({ id: POOL_DROP })
  const members = rosterMembers(plan)
  const known = members.map(id => catalog.get(id)).filter((c): c is Character => !!c)
  const shown = new Set(applyFilter(known, filter).map(c => c.id))
  const matches = (id: string) => !catalog.has(id) || shown.has(id)

  return (
    <section ref={setNodeRef} aria-label="Roster pool" className={`pool card${open ? ' open' : ''}${isOver ? ' over' : ''}`}>
      <button type="button" className="drawer-handle" onClick={() => setOpen(o => !o)}>Roster {open ? '▼' : '▲'}</button>
      <div className="pool-body">
        <Filters value={filter} onChange={setFilter} placeholder="Search your roster…" />
        {members.length === 0 && <p className="muted">Your roster is empty. Pick characters on the Roster tab first.</p>}
        <div className="team-rows">
          {plan.teams.map((box, t) => (
            <div key={t} role="group" aria-label={`Team ${t + 1}`} className={`team-row${selectedTeam === t ? ' selected' : ''}`}>
              {box.some(Boolean) ? <TeamGrip team={t} selected={selectedTeam === t} onTap={onTapTeam} /> : <span className="team-handle off" aria-hidden />}
              {box.map((id, s) => id
                ? <PoolItem key={s} id={id} char={catalog.get(id)} period={period} plan={plan} owned={owned}
                    problems={problems} selected={selectedId === id} onTap={onTap} faded={!matches(id)} />
                : <span key={s} className="pool-empty" aria-hidden />)}
            </div>
          ))}
        </div>
        <div className="legend">
          <span><i className="lg fortune">▲</i>Fortune (buffed)</span>
          <span><i className="lg fairwind">▲</i>Fairwind (ignores ban)</span>
          <span>Number = uses left · T trial · F friend · ⋮⋮ places the whole team</span>
        </div>
      </div>
    </section>
  )
}
