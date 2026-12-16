import { useDraggable, useDroppable } from '@dnd-kit/core'
import type { ReactNode } from 'react'
import type { Catalog, Period } from '../../data/types'
import type { Plan } from '../../plan/plan'
import type { OwnedMap } from '../../plan/storage'
import { eidolonFor, showTrial } from '../eidolon'
import Portrait from '../Portrait'
import { spotId, type RosterDrag } from './dnd'

/** A team spot: a drop target, and draggable when it holds someone. */
function Spot({ team, spot, charId, children }: { team: number; spot: number; charId: string | null; children: ReactNode }) {
  const ref = { team, spot }
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: spotId(ref) })
  const data: RosterDrag | undefined = charId ? { charId, fromSpot: ref } : undefined
  const { setNodeRef: dragRef, attributes, listeners, isDragging } = useDraggable({ id: `drag-${spotId(ref)}`, data, disabled: !charId })
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { role, tabIndex, ...attrs } = attributes
  return (
    <div ref={el => { dropRef(el); dragRef(el) }} {...(charId ? attrs : {})} {...(charId ? listeners : {})}
      className={`spot-wrap${isOver ? ' over' : ''}${isDragging ? ' dragging' : ''}`}>{children}</div>
  )
}

interface Props {
  plan: Plan; period: Period; catalog: Catalog; owned: OwnedMap; notOwned: (id: string) => boolean
  selected: number | null
  onSelect: (team: number | null) => void
  onRemove: (charId: string) => void
}

/** The team boxes on the Roster tab: select a box, tap a spot to take its character out. */
export default function TeamBoxes({ plan, period, catalog, owned, notOwned, selected, onSelect, onRemove }: Props) {
  return (
    <div className="team-boxes">
      {plan.teams.map((box, t) => {
        const n = t + 1
        const on = selected === t
        return (
          <div key={t} role="group" aria-label={`Team ${n}`} className={`team-box card${on ? ' selected' : ''}`}>
            <button type="button" className="team-head" aria-pressed={on} aria-label={`Select team ${n}`}
              onClick={() => onSelect(on ? null : t)}>
              <span>Team {n}</span><span className="muted">{box.filter(Boolean).length}/{box.length}</span>
            </button>
            <div className="spots">
              {box.map((id, s) => {
                if (!id) return <Spot key={s} team={t} spot={s} charId={null}><div role="button" tabIndex={-1} className="spot empty" aria-label={`Team ${n} spot ${s + 1}, empty`} onClick={() => onSelect(t)} /></Spot>
                const c = catalog.get(id)
                const name = c?.name ?? `Unknown character (id ${id})`
                return (
                  <Spot key={s} team={t} spot={s} charId={id}><Portrait id={id} char={c} size={48} role="button" tabIndex={0} className="spot"
                    aria-label={`Team ${n} spot ${s + 1}: ${name}`}
                    trial={showTrial(period, owned, id)} friend={plan.friend === id}
                    fortune={period.fortune.includes(id)} fairwind={period.fairwind.includes(id)}
                    notOwned={notOwned(id)} eidolon={eidolonFor(plan, owned, id)}
                    onClick={() => onRemove(id)}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRemove(id) } }} /></Spot>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
