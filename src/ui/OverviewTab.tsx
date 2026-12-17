import { toBlob, toPng } from 'html-to-image'
import { useMemo, useRef, useState } from 'react'
import { teamName } from '../plan/plan'
import { encodePlan, shareUrl } from '../plan/share'
import { createShortLink } from '../plan/shortLink'
import { findProblems, problemsFor, type Problem } from '../rules/problems'
import { layoutOf } from '../rules/roster'
import { playedStages } from '../rules/stages'
import Portrait from './Portrait'
import type { TabProps } from './RosterTab'
import { StageGlyph } from './stages/RouteMap'
import { useToast } from './Toast'
import { eidolonFor, showTrial } from './eidolon'

export default function OverviewTab(props: TabProps & { problems?: Problem[] }) {
  const { period, catalog, plan, owned } = props
  const toast = useToast()
  const ref = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const layout = layoutOf(plan, period)
  const stages = playedStages(layout.stages, plan.route)
  const problems = useMemo(() => props.problems ?? findProblems(plan, period, catalog), [props.problems, plan, period, catalog])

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
      a.download = `isee-odyssey-${plan.periodId}.png`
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
    const link = createShortLink(encodePlan(plan, owned), location.origin).then(short => {
      if (short) return short
      fellBack = true
      return shareUrl(plan, owned, `${location.origin}/`)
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

  const face = (id: string, stageId?: string) => {
    const warning = problemsFor(problems, id, stageId).map(p => p.message).join(' · ') || undefined
    return (
      <Portrait key={`${stageId}-${id}`} id={id} char={catalog.get(id)} size={stageId ? 48 : 32} warning={warning}
        trial={showTrial(period, owned, id, plan)} friend={plan.friend === id}
        fortune={period.fortune.includes(id)} fairwind={period.fairwind.includes(id)} eidolon={stageId ? eidolonFor(plan, owned, id, period) : undefined} />
    )
  }

  return (
    <div className="overview-tab">
      <div className="overview-actions">
        <button type="button" className="btn primary" onClick={copyImage} disabled={busy}>{busy ? 'Creating…' : 'Copy image'}</button>
        <button type="button" className="btn" onClick={exportPng} disabled={busy}>Save PNG</button>
        <button type="button" className="btn" onClick={copyLink}>Copy share link</button>
        <span className="muted">The link holds your plan and your characters. Short links last a year.</span>
      </div>
      <div ref={ref} className="overview card">
        <div className="ov-head">
          <div className="ov-title">Isee's Odyssey · {period.name} <span className={`status ${period.status}`}>{period.status === 'live' ? 'LIVE' : 'PREVIEW'}</span></div>
          <div className="ov-bans">Banned: {[...period.bannedElements, ...period.bannedPaths].join(', ') || 'none'}</div>
        </div>
        <ol className="ov-rows" aria-label="Stages in route order">
          {stages.map(s => (
            <li key={s.id} className={`ov-row ${s.type}`} aria-label={`Stage ${s.id}`}>
              <div className="ov-label"><b>{s.id}</b><span>{s.type}</span></div>
              <div className="ov-enemy">
                <span className={`foe ${s.type}`}>{s.enemy?.icon ? <img src={`/enemies/${s.enemy.icon}`} alt="" />
                  : s.type === 'normal' ? <img className="emblem" src="/icons/normal-wave.png" alt="" /> : <StageGlyph type={s.type} />}</span>
                <span>{s.enemy?.name ?? 'Normal wave'}</span>
              </div>
              <div className="ov-team">
                {plan.stageTeams[s.id] != null && <span className="ov-team-name">{teamName(plan, plan.stageTeams[s.id]!)}</span>}
                {Array.from({ length: s.slots }, (_, i) => {
                  const id = plan.slots[s.id]?.[i]
                  return id ? face(id, s.id) : <span key={i} className="ov-empty" />
                })}
              </div>
              <div className="ov-note">{plan.notes[s.id]}</div>
            </li>
          ))}
        </ol>
        <div className="ov-foot">Made with Isee's Odyssey Planner · unofficial fan tool</div>
      </div>
    </div>
  )
}
