import { useState } from 'react'
import Footer from './Footer'
import Header, { type TabId } from './Header'
import MyCharacters from './MyCharacters'
import { ToastProvider } from './Toast'
import { usePlanner } from './usePlanner'

function Planner() {
  const planner = usePlanner()
  const [tab, setTab] = useState<TabId>('roster')
  const [myChars, setMyChars] = useState(planner.owned === null)
  return (
    <div className="app">
      <Header planner={planner} tab={tab} onTab={setTab} onMyCharacters={() => setMyChars(true)} />
      <main className="panel-area" role="tabpanel">
        {tab === 'roster' && <p className="muted">Roster</p>}
        {tab === 'stages' && <p className="muted">Stages</p>}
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
