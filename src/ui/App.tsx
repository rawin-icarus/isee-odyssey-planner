import { useCallback, useEffect, useState } from 'react'
import { allCharacters } from '../data/catalog'
import { CHARS_BROKEN, readChars, type CharsRead } from '../plan/charsLink'
import { currentPlanLink } from '../plan/share'
import { loadNewsSeen, loadPeriodMenuSeen, saveNewsSeen, savePeriodMenuSeen } from '../plan/storage'
import { CharsDialog } from './CharsOffer'
import FeedbackDialog from './feedback/FeedbackDialog'
import Footer from './Footer'
import Header, { type TabId } from './Header'
import MyCharacters from './MyCharacters'
import OverviewTab from './OverviewTab'
import RosterTab, { type TabProps } from './RosterTab'
import SharedBanner from './SharedBanner'
import SpecialsDialog from './SpecialsDialog'
import StagesTab from './stages/StagesTab'
import { ToastProvider } from './Toast'
import { clearHash, usePlanner } from './usePlanner'
import { layoutOf } from '../rules/roster'
import WhatsNew, { NEWS_ID } from './WhatsNew'

function Planner() {
  const planner = usePlanner()
  const [tab, setTab] = useState<TabId>('roster')
  const { toast, catalog } = planner
  // A characters link: from the address bar on load, or opened later in this same tab.
  const [charsRead, setCharsRead] = useState<CharsRead>(() => readChars(location.hash, catalog))
  const offer = charsRead.status === 'ok' ? charsRead : null
  useEffect(() => {
    const onHash = () => {
      const r = readChars(location.hash, catalog)
      if (r.status !== 'none') setCharsRead(r)
      // A plan link opened in this tab, or Back from one: only the address changed, so load the page as any other link does.
      else location.reload()
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [catalog])
  useEffect(() => {
    if (charsRead.status !== 'broken') return
    toast(CHARS_BROKEN)
    clearHash()
  }, [charsRead, toast])
  const closeOffer = useCallback(() => { setCharsRead({ status: 'none' }); clearHash() }, [])
  const [myChars, setMyChars] = useState(planner.myOwned === null && planner.viewing === 'own')
  const [feedback, setFeedback] = useState(false)
  const [specials, setSpecials] = useState(false)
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
    cones: planner.cones, onCone: planner.setCone, onEidolon: planner.setEidolon,
    onSpecials: planner.plan.bans && (() => setSpecials(true)),
    ownStages: planner.plan.bans && layoutOf(planner.plan, planner.basePeriod).stages,
  }
  return (
    <div className="app">
      <Header planner={planner} tab={tab} onTab={setTab} onMyCharacters={() => setMyChars(true)}
        newBadge={!menuSeen} onPeriodMenu={onPeriodMenu} onSpecials={() => setSpecials(true)} />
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
      <Footer onFeedback={() => setFeedback(true)} onNews={() => setNews(true)} />
      {news && !offer && <WhatsNew onClose={closeNews} />}
      {feedback && (
        <FeedbackDialog onClose={() => setFeedback(false)}
          planUrl={planner.plan.roster.length ? currentPlanLink(planner.plan, planner.owned, planner.cones) : null} />
      )}
      {specials && <SpecialsDialog period={planner.period} catalog={catalog} ownedIds={planner.ownedIds} dispatch={planner.dispatch} onClose={() => setSpecials(false)} />}
      {offer && (
        <CharsDialog owned={planner.myOwned} incoming={offer.owned} cones={planner.myCones} incomingCones={offer.cones} unknown={offer.unknownIds.length} onCancel={closeOffer}
          onSave={(next, cones) => { planner.setOwned(next, cones); setMyChars(false); closeOffer(); toast('Characters saved.') }} />
      )}
      {myChars && !offer && <MyCharacters owned={planner.myOwned} cones={planner.myCones} onCone={planner.setMyCone} setOwned={planner.setOwned} onClose={() => setMyChars(false)} />}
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
