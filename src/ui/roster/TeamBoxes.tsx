import type { Catalog, Period } from '../../data/types'
import type { Plan } from '../../plan/plan'
import type { OwnedMap } from '../../plan/storage'
import { eidolonFor } from '../eidolon'
import Portrait from '../Portrait'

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
                if (!id) return <div key={s} role="button" tabIndex={-1} className="spot empty" aria-label={`Team ${n} spot ${s + 1}, empty`} onClick={() => onSelect(t)} />
                const c = catalog.get(id)
                const name = c?.name ?? `Unknown character (id ${id})`
                return (
                  <Portrait key={s} id={id} char={c} size={48} role="button" tabIndex={0} className="spot"
                    aria-label={`Team ${n} spot ${s + 1}: ${name}`}
                    trial={period.trials.includes(id)} friend={plan.friend === id}
                    fortune={period.fortune.includes(id)} fairwind={period.fairwind.includes(id)}
                    notOwned={notOwned(id)} eidolon={eidolonFor(plan, owned, id)}
                    onClick={() => onRemove(id)}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRemove(id) } }} />
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
