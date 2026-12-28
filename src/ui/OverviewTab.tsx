import { toBlob, toPng } from 'html-to-image'
import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { teamName, teamNote } from '../plan/plan'
import { currentPlanLink, encodePlan } from '../plan/share'
import { loadOverviewLayout, loadShowBench, saveOverviewLayout, saveShowBench, type OverviewLayout } from '../plan/storage'
import { createShortLink } from '../plan/shortLink'
import { benchOf } from '../rules/bench'
import { isBanned, problemsFor, type Problem } from '../rules/problems'
import { layoutOf, teamsIn } from '../rules/roster'
import { playedStages } from '../rules/stages'
import Portrait from './Portrait'
import type { TabProps } from './RosterTab'
import { EnemyIcon } from './EnemyCard'
import { useToast } from './Toast'
import { coneFor, eidolonFor, showTrial } from './eidolon'
import { planText } from './planText'

export default function OverviewTab(props: TabProps & { problems: Problem[] }) {
  const { period, catalog, plan, owned, ownedIds, cones = {}, problems } = props
  const toast = useToast()
  const ref = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const [showBench, setShowBench] = useState(loadShowBench)
  const toggleBench = () => { setShowBench(!showBench); saveShowBench(!showBench) }
  const [picked, setPicked] = useState(loadOverviewLayout)
  const view = picked ?? 'wide'
  const pickView = (v: OverviewLayout) => { setPicked(v); saveOverviewLayout(v) }
  const bench = useMemo(() => (showBench ? benchOf(plan, period, catalog, ownedIds) : []), [showBench, plan, period, catalog, ownedIds])
  const layout = layoutOf(plan, period)
  const stages = playedStages(layout.stages, plan.route)
  const extras = plan.teams.slice(teamsIn(plan, period)).flat().filter((id): id is string => !!id)

  // While capturing, shrink the card to its content so the picture has no empty strip on the right.
  const capture = <T,>(render: (node: HTMLElement, opts: typeof imageOptions) => Promise<T>, node: HTMLElement) => {
    node.classList.add('exporting')
    return render(node, imageOptions).finally(() => node.classList.remove('exporting'))
  }
  const exportPng = async () => {
    if (!ref.current) return
    setBusy(true)
    try {
      const url = await capture(toPng, ref.current)
      const a = document.createElement('a')
      a.href = url
      a.download = `isee-odyssey-${plan.periodId}${plan.bans ? '-custom' : ''}.png`
      a.click()
    } catch {
      toast("Couldn't create the image. Try again.")
    } finally {
      setBusy(false)
    }
  }
  const imageOptions = { pixelRatio: 2, backgroundColor: '#111214', cacheBust: true }
  // Copy the picture straight to the clipboard, ready to paste into Discord.
  const copyImage = async () => {
    if (!ref.current) return
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      toast("Your browser can't copy images. Use Save PNG instead.")
      return
    }
    setBusy(true)
    try {
      const node = ref.current
      // Pass the blob as a promise so Safari keeps the click's permission while the image renders.
      const blob = capture(toBlob, node).then(b => { if (!b) throw new Error('no image'); return b })
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      toast('Image copied. Paste it into Discord with Ctrl+V.')
    } catch {
      toast("Couldn't copy the image. Try Save PNG instead.")
    } finally {
      setBusy(false)
    }
  }
  const copyLink = async () => {
    // Short link from the server; if that fails, the full link (it holds everything too).
    let fellBack = false
    const link = createShortLink(encodePlan(plan, owned, cones), location.origin).then(short => {
      if (short) return short
      fellBack = true
      return currentPlanLink(plan, owned, cones)
    })
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        // Pass a promise so Safari keeps the click's permission while the link is made.
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': link.then(t => new Blob([t], { type: 'text/plain' })) })])
      } else {
        await navigator.clipboard.writeText(await link)
      }
      toast(fellBack ? "Couldn't make a short link, copied the full link instead." : 'Link copied')
    } catch {
      toast("Couldn't copy. Your browser blocked the clipboard.")
    }
  }

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(planText({ plan, period, catalog, owned, cones, stages, extras, bench }))
      toast('Text copied')
    } catch {
      toast("Couldn't copy. Your browser blocked the clipboard.")
    }
  }

  const face = (id: string, stageId?: string) => {
    const warning = problemsFor(problems, id).map(p => p.message).join(' · ') || undefined
    return (
      <Portrait key={`${stageId}-${id}`} id={id} char={catalog.get(id)} size={stageId ? 48 : 32} warning={warning} dimmed={isBanned(problems, id)}
        trial={showTrial(period, owned, id, plan)} friend={plan.friend === id}
        fortune={period.fortune.includes(id)} fairwind={period.fairwind.includes(id)} eidolon={eidolonFor(plan, owned, id, period)}
        cone={stageId ? coneFor(plan, owned, cones, id, period) : undefined} />
    )
  }

  return (
    <div className="overview-tab">
      <div className="overview-actions">
        <button type="button" className="btn primary" onClick={copyImage} disabled={busy}>{busy ? 'Creating…' : 'Copy image'}</button>
        <button type="button" className="btn" onClick={exportPng} disabled={busy}>Save PNG</button>
        <button type="button" className="btn" onClick={copyLink}>Copy share link</button>
        <button type="button" className="btn" onClick={copyText} title="Your teams and stages as plain text, for a chat or an AI">Copy as text</button>
        <button type="button" role="switch" aria-checked={showBench} className={`switch${showBench ? ' on' : ''}`} onClick={toggleBench}
          title="Add the owned characters that aren't in a team (banned ones left out) to the card, so others can suggest swaps">
          <span className="switch-track" aria-hidden />Show bench
        </button>
        <span className="muted">The link holds your plan and your characters. Short links last a year.</span>
        <span className="view-toggle ov-view" role="radiogroup" aria-label="Layout">
          <button type="button" role="radio" aria-checked={view === 'wide'} aria-label="One screen view" title="The whole route on one screen, in two columns"
            className={view === 'wide' ? 'on' : ''} onClick={() => pickView('wide')}>
            One screen{!picked && <span className="new-badge">NEW</span>}
          </button>
          <button type="button" role="radio" aria-checked={view === 'list'} aria-label="List view" title="The layout from before: one stage per row, like the copied image"
            className={view === 'list' ? 'on' : ''} onClick={() => pickView('list')}>
            List
          </button>
        </span>
      </div>
      <div ref={ref} className={`overview card${view === 'wide' ? ' wide' : ''}`}>
        <div className="ov-head">
          <div className="ov-title">Isee's Odyssey · {period.name}{period.status !== 'custom' && <> <span className={`status ${period.status}`}>{period.status.toUpperCase()}</span></>}</div>
          <div className="ov-bans">Banned: {[...period.bannedElements, ...period.bannedPaths].join(', ') || 'none'}</div>
        </div>
        <ol className="ov-rows" style={{ '--rows': Math.ceil(stages.length / 2) } as CSSProperties} aria-label="Stages in route order">
          {stages.map(s => (
            <li key={s.id} className={`ov-row ${s.type}`} aria-label={`Stage ${s.id}`}>
              <div className="ov-label"><b>{s.id}</b><span>{s.type}</span></div>
              <div className="ov-enemy">
                <span className={`foe ${s.type}`}><EnemyIcon stage={s} /></span>
                <span>{s.enemy?.name ?? 'Normal wave'}</span>
              </div>
              <div className="ov-team">
                {plan.stageTeams[s.id] != null && <span className="ov-team-name">{teamName(plan, plan.stageTeams[s.id]!)}
                  {!!plan.stageSwaps?.[s.id]?.length && <small>edited</small>}</span>}
                {Array.from({ length: s.slots }, (_, i) => {
                  const id = plan.slots[s.id]?.[i]
                  return id ? face(id, s.id) : <span key={i} className="ov-empty" />
                })}
              </div>
              <div className="ov-note">{(() => {
                const t = plan.stageTeams[s.id]
                const tn = t != null ? teamNote(plan, t).trim() : ''
                const sn = plan.notes[s.id] ?? ''
                return <>{tn && <span className="ov-team-note">{tn}</span>}{tn && sn && <span className="ov-sep">·</span>}{sn}</>
              })()}</div>
            </li>
          ))}
        </ol>
        {extras.length > 0 && (
          <section className="ov-bench" aria-label="Extras">
            <div className="ov-bench-head"><b>EXTRAS</b></div>
            <div className="ov-bench-grid">{extras.map(id => face(id))}</div>
          </section>
        )}
        {showBench && (
          <section className="ov-bench" aria-label="Bench">
            <div className="ov-bench-head"><b>BENCH</b>
              <span>{bench.length ? `${bench.length} owned, not in a team` : 'Everyone you own is in a team.'}</span></div>
            {bench.length > 0 && <div className="ov-bench-grid">{bench.map(c => (
              <Portrait key={c.id} id={c.id} char={c} size={32} eidolon={owned[c.id]}
                fortune={period.fortune.includes(c.id)} fairwind={period.fairwind.includes(c.id)} />
            ))}</div>}
          </section>
        )}
        <div className="ov-foot">Made with Isee's Odyssey Planner · unofficial fan tool</div>
      </div>
    </div>
  )
}
