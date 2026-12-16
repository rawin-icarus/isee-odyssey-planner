import { toPng } from 'html-to-image'
import { useMemo, useRef, useState } from 'react'
import { shareUrl } from '../plan/share'
import { findProblems, problemsFor, type Problem } from '../rules/problems'
import { layoutOf, rosterMembers } from '../rules/roster'
import { playedStages } from '../rules/stages'
import Portrait from './Portrait'
import type { TabProps } from './RosterTab'
import { StageGlyph } from './stages/RouteMap'
import { useToast } from './Toast'
import { eidolonFor } from './eidolon'

export default function OverviewTab(props: TabProps & { problems?: Problem[] }) {
  const { period, catalog, plan, owned } = props
  const toast = useToast()
  const ref = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const layout = layoutOf(plan, period)
  const stages = playedStages(layout.stages, plan.route)
  const problems = useMemo(() => props.problems ?? findProblems(plan, period, catalog), [props.problems, plan, period, catalog])
  const members = rosterMembers(plan)

  const exportPng = async () => {
    if (!ref.current) return
    setBusy(true)
    try {
      const url = await toPng(ref.current, { pixelRatio: 2, backgroundColor: '#111214', cacheBust: true })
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
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(plan, location.origin + location.pathname))
      toast('Link copied')
    } catch {
      toast("Couldn't copy. Your browser blocked the clipboard.")
    }
  }

  const face = (id: string, stageId?: string) => {
    const warning = problemsFor(problems, id, stageId).map(p => p.message).join(' · ') || undefined
    return (
      <Portrait key={`${stageId}-${id}`} id={id} char={catalog.get(id)} size={stageId ? 48 : 32} warning={warning}
        trial={period.trials.includes(id)} friend={plan.friend === id}
        fortune={period.fortune.includes(id)} fairwind={period.fairwind.includes(id)} eidolon={stageId ? eidolonFor(plan, owned, id) : undefined} />
    )
  }

  return (
    <div className="overview-tab">
      <div className="overview-actions">
        <button type="button" className="btn primary" onClick={exportPng} disabled={busy}>{busy ? 'Creating…' : 'Export PNG'}</button>
        <button type="button" className="btn" onClick={copyLink}>Copy share link</button>
        <span className="muted">The link holds your whole plan. Nothing is stored on a server.</span>
      </div>
      <div ref={ref} className="overview card">
        <div className="ov-head">
          <div>
            <div className="ov-title">Isee's Odyssey · {period.name} <span className={`status ${period.status}`}>{period.status === 'live' ? 'LIVE' : 'PREVIEW'}</span></div>
            <div className="ov-bans">Banned: {[...period.bannedElements, ...period.bannedPaths].join(', ') || 'none'}</div>
          </div>
          <div className="ov-roster" aria-label="Roster">{members.map(id => face(id))}</div>
        </div>
        <ol className="ov-rows" aria-label="Stages in route order">
          {stages.map(s => (
            <li key={s.id} className={`ov-row ${s.type}`} aria-label={`Stage ${s.id}`}>
              <div className="ov-label"><b>{s.id}</b><span>{s.type}</span></div>
              <div className="ov-enemy">
                <span className={`foe ${s.type}`}>{s.enemy?.icon ? <img src={`/enemies/${s.enemy.icon}`} alt="" /> : <StageGlyph type={s.type} />}</span>
                <span>{s.enemy?.name ?? 'Normal wave'}</span>
              </div>
              <div className="ov-team">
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
