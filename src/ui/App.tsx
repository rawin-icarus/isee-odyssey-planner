import { useEffect, useState } from 'react'
import { allCharacters } from '../data/catalog'
import { CUSTOM_ID } from '../plan/bans'
import { currentPlanLink } from '../plan/share'
import { loadNewsSeen, loadPeriodMenuSeen, saveNewsSeen, savePeriodMenuSeen } from '../plan/storage'
import FeedbackDialog from './feedback/FeedbackDialog'
import Footer from './Footer'
import Header, { type TabId } from './Header'
import MyCharacters from './MyCharacters'
import OverviewTab from './OverviewTab'
import RosterTab, { type TabProps } from './RosterTab'
import SharedBanner from './SharedBanner'
import StagesTab from './stages/StagesTab'
import { ToastProvider } from './Toast'
import { usePlanner } from './usePlanner'
import WhatsNew, { NEWS_ID } from './WhatsNew'

function Planner() {
  const planner = usePlanner()
  const [tab, setTab] = useState<TabId>('roster')
  const [myChars, setMyChars] = useState(planner.myOwned === null && planner.viewing === 'own')
  const [feedback, setFeedback] = useState(false)
  // News is for players who were here before. On a first visit everything is new, so it counts as seen.
  const [firstVisit] = useState(planner.myOwned === null && planner.ownPlan.roster.length === 0)
  const [news, setNews] = useState(!firstVisit && planner.viewing === 'own' && !loadNewsSeen(NEWS_ID))
  useEffect(() => { if (firstVisit) saveNewsSeen(NEWS_ID) }, [firstVisit])
  const closeNews = () => { saveNewsSeen(NEWS_ID); setNews(false) }
  const [menuSeen, setMenuSeen] = useState(loadPeriodMenuSeen)
  const onPeriodMenu = () => { if (!menuSeen) { savePeriodMenuSeen(); setMenuSeen(true) } }
  const tabProps: TabProps = {
    period: planner.period, catalog: planner.catalog, allCharacters,
    plan: planner.plan, dispatch: planner.dispatch, owned: planner.owned ?? {}, ownedIds: planner.ownedIds,
  }
  return (
    <div className="app">
      <Header planner={planner} tab={tab} onTab={setTab} onMyCharacters={() => setMyChars(true)}
        newBadge={!menuSeen} onPeriodMenu={onPeriodMenu} />
      {planner.viewing === 'shared' && (
        <SharedBanner periodName={planner.period.name} theirBox={planner.sharedHasBox} ownHasRoster={planner.saveReplaces}
          onSave={planner.saveShared} onLeave={planner.leaveShared} />
      )}
      <main key={tab} className="panel-area" role="tabpanel">
        {tab === 'roster' && <RosterTab {...tabProps} onNext={() => { setTab('stages'); scrollTo(0, 0) }}
          onMyCharacters={planner.viewing === 'own' ? () => setMyChars(true) : undefined} />}
        {tab === 'stages' && <StagesTab {...tabProps} problems={planner.problems} onNext={() => { setTab('overview'); scrollTo(0, 0) }} />}
        {tab === 'overview' && <OverviewTab {...tabProps} problems={planner.problems} />}
      </main>
      <Footer onFeedback={() => setFeedback(true)} />
      {news && <WhatsNew onClose={closeNews} onTry={() => { planner.setPeriodId(CUSTOM_ID); onPeriodMenu(); closeNews() }} />}
      {feedback && (
        <FeedbackDialog onClose={() => setFeedback(false)}
          planUrl={planner.plan.roster.length ? currentPlanLink(planner.plan, planner.owned) : null} />
      )}
      {myChars && <MyCharacters owned={planner.myOwned} setOwned={planner.setOwned} onClose={() => setMyChars(false)} />}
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
