import { useState } from 'react'
import type { Planner } from './usePlanner'
import BanEditor from './BanEditor'
import Tip from './Tip'
import { CUSTOM_ID } from '../plan/bans'
import { rosterCount, shownMax } from '../rules/roster'

export type TabId = 'roster' | 'stages' | 'overview'

interface Props { planner: Planner; tab: TabId; onTab: (t: TabId) => void; onMyCharacters: () => void
  /** NEW badge by the period dropdown; onPeriodMenu fires when the dropdown is used. */
  newBadge: boolean; onPeriodMenu: () => void
  /** Opens the Trial, Fortune and Fairwind window (Custom only). */
  onSpecials: () => void }

export default function Header({ planner, tab, onTab, onMyCharacters, newBadge, onPeriodMenu, onSpecials }: Props) {
  const { period, basePeriod, periods, plan, dispatch, setPeriodId } = planner
  const max = shownMax(plan, period)
  // Choosing Custom opens its pop-up; arriving by a shared link doesn't.
  const [choseCustom, setChoseCustom] = useState(false)
  const tabs: [TabId, string][] = [
    ['roster', `1 · Roster ${rosterCount(plan, period)}/${max}`],
    ['stages', '2 · Stages'],
    ['overview', '3 · Overview'],
  ]
  const badges = (
    <>
      {period.bannedElements.map(e => (
        <span key={e} className="ban"><img src={`/icons/elements/${e}.png`} alt="" />{e}</span>
      ))}
      {period.bannedPaths.map(p => (
        <span key={p} className="ban"><img src={encodeURI(`/icons/paths/${p}.png`)} alt="" />{p}</span>
      ))}
      {!period.bannedElements.length && !period.bannedPaths.length && <span className="ban">none</span>}
    </>
  )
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
        <span className={`period-pick${newBadge ? ' highlight' : ''}`}>
          <select aria-label="Challenge period" value={plan.bans ? CUSTOM_ID : period.id} onPointerDown={onPeriodMenu} onChange={e => { onPeriodMenu(); setChoseCustom(e.target.value === CUSTOM_ID); setPeriodId(e.target.value) }}>
            {periods.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value={CUSTOM_ID}>Custom</option>
          </select>
          {newBadge && <span className="new-badge" title="New in this menu: Custom">NEW</span>}
        </span>
        <span className={`status ${period.status}`}>{period.status.toUpperCase()}</span>
        {period.status === 'preview' && <Tip id="preview-tip" label="What preview means">Preview: enemies and rules may change before 5.0.</Tip>}
        {plan.bans && <Tip id="custom-tip" label="What you can change">Click the bans here to change them, or to choose the Trial, Fortune and Fairwind characters. Click any enemy on Roster or Stages to choose another one.</Tip>}
        <span className="banned-label">Banned:</span>
        {plan.bans
          ? <BanEditor startOpen={choseCustom} onSpecials={onSpecials} bans={plan.bans} base={basePeriod} onChange={bans => dispatch({ type: 'setBans', bans })}
              onResetEnemies={plan.enemies && (() => dispatch({ type: 'resetEnemies' }))}
              onCopy={planner.viewing === 'own' ? planner.copyFromBase : undefined}>{badges}</BanEditor>
          : <span className="bans">{badges}</span>}
      </div>
      {planner.viewing === 'own' && <button className="btn" onClick={onMyCharacters}>My characters</button>}
    </header>
  )
}
