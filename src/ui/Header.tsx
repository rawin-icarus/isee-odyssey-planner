import type { Planner } from './usePlanner'
import { rosterCount, layoutOf } from '../rules/roster'

export type TabId = 'roster' | 'stages' | 'overview'

interface Props { planner: Planner; tab: TabId; onTab: (t: TabId) => void; onMyCharacters: () => void }

export default function Header({ planner, tab, onTab, onMyCharacters }: Props) {
  const { period, periods, plan, setPeriodId } = planner
  const max = layoutOf(plan, period).roster
  const tabs: [TabId, string][] = [
    ['roster', `1 · Roster ${rosterCount(plan, period)}/${max}`],
    ['stages', '2 · Stages'],
    ['overview', '3 · Overview'],
  ]
  return (
    <header className="top">
      <div className="logo">Isee's Odyssey Planner</div>
      <nav className="tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`tab${tab === id ? ' on' : ''}`} onClick={() => onTab(id)}>
            {label}
          </button>
        ))}
      </nav>
      <div className="period">
        <select aria-label="Challenge period" value={period.id} onChange={e => setPeriodId(e.target.value)}>
          {periods.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <span className={`status ${period.status}`}>{period.status === 'live' ? 'LIVE' : 'PREVIEW'}</span>
        <span className="banned-label">Banned:</span>
        {period.bannedElements.map(e => (
          <span key={e} className="ban"><img src={`/icons/elements/${e}.png`} alt="" />{e}</span>
        ))}
        {period.bannedPaths.map(p => (
          <span key={p} className="ban"><img src={encodeURI(`/icons/paths/${p}.png`)} alt="" />{p}</span>
        ))}
      </div>
      {planner.viewing === 'own' && <button className="btn" onClick={onMyCharacters}>My characters</button>}
    </header>
  )
}
