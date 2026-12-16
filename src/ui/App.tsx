import { useState } from 'react'
import { allCharacters } from '../data/catalog'
import Footer from './Footer'
import Header, { type TabId } from './Header'
import MyCharacters from './MyCharacters'
import RosterTab, { type TabProps } from './RosterTab'
import StagesTab from './stages/StagesTab'
import { ToastProvider } from './Toast'
import { usePlanner } from './usePlanner'

function Planner() {
  const planner = usePlanner()
  const [tab, setTab] = useState<TabId>('roster')
  const [myChars, setMyChars] = useState(planner.owned === null)
  const tabProps: TabProps = {
    period: planner.period, catalog: planner.catalog, allCharacters,
    plan: planner.plan, dispatch: planner.dispatch, owned: planner.owned ?? {}, ownedIds: planner.ownedIds,
  }
  return (
    <div className="app">
      <Header planner={planner} tab={tab} onTab={setTab} onMyCharacters={() => setMyChars(true)} />
      <main className="panel-area" role="tabpanel">
        {tab === 'roster' && <RosterTab {...tabProps} />}
        {tab === 'stages' && <StagesTab {...tabProps} problems={planner.problems} />}
        {tab === 'overview' && <p className="muted">Overview</p>}
      </main>
      <Footer />
      {myChars && <MyCharacters owned={planner.owned} setOwned={planner.setOwned} onClose={() => setMyChars(false)} />}
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <Planner />
    </ToastProvider>
  )
}
