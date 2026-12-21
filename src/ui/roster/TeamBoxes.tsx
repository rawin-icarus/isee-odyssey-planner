import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Catalog, Period } from '../../data/types'
import { TEAM_NAME_MAX, TEAM_NOTE_MAX, teamName, teamNote, type Plan } from '../../plan/plan'
import type { Cone, ConeMap } from '../../plan/cones'
import type { OwnedMap } from '../../plan/storage'
import { coneFor, conesInPlan, eidolonFor, showTrial } from '../eidolon'
import Portrait from '../Portrait'
import { eligibility } from '../../rules/eligibility'
import ConePicker from './ConePicker'
import { spotId, type RosterDrag } from './dnd'

/** A team spot: a drop target, and draggable when it holds someone. */
function Spot({ team, spot, charId, children }: { team: number; spot: number; charId: string | null; children: ReactNode }) {
  const ref = { team, spot }
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: spotId(ref) })
  const data: RosterDrag | undefined = charId ? { charId, fromSpot: ref } : undefined
  const { setNodeRef: dragRef, attributes, listeners, isDragging } = useDraggable({ id: `drag-${spotId(ref)}`, data, disabled: !charId })
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { role, tabIndex, ...attrs } = attributes
  return (
    <div ref={el => { dropRef(el); dragRef(el) }} {...(charId ? attrs : {})} {...(charId ? listeners : {})}
      className={`spot-wrap${isOver ? ' over' : ''}${isDragging ? ' dragging' : ''}`}>{children}</div>
  )
}

interface Props {
  plan: Plan; period: Period; catalog: Catalog; owned: OwnedMap; notOwned: (id: string) => boolean
  /** Your own light cones; the friend's and trial ones are in the plan. */
  cones: ConeMap
  onCone: (charId: string, cone: Cone | null) => void
  /** Sets the Eidolon of a character in `owned`; left out when it can't be changed. */
  onEidolon?: (charId: string, eidolon: number | null) => void
  onFriendEidolon: (eidolon: number | null) => void
  onPlanCone: (charId: string, cone: Cone | null) => void
  /** Switches a trial character you own between the trial version and your own copy. */
  onTrialCopy: (charId: string, trial: boolean) => void
  selected: number | null
  onSelect: (team: number | null) => void
  onRemove: (charId: string) => void
  onRename: (team: number, name: string) => void
  onTeamNote: (team: number, text: string) => void
  /** Extra control drawn on a placed card (the Trailblazer path badge). */
  badge?: (charId: string) => ReactNode
}

const LONG_NOTE = 60
const COUNT_FROM = 80

/** The team's note, beside the portraits. Grows to fit its text (never an inner scrollbar); Enter adds no new line. */
function TeamNote({ team, value, onChange }: { team: number; value: string; onChange: (team: number, text: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  // Fallback for browsers without CSS field-sizing: size the box to its text, again whenever the
  // width can change (window resize, the note moving under the portraits, a late web font).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || CSS.supports?.('field-sizing', 'content')) return
    const fit = () => {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`
    }
    fit()
    window.addEventListener('resize', fit)
    document.fonts?.ready.then(fit)
    return () => window.removeEventListener('resize', fit)
  }, [value])
  // Past 60 characters the text gets a little smaller so a long note stays short; from 80 a counter shows why typing stops at 100.
  return (
    <div className="team-note-wrap">
      <textarea ref={ref} className={`team-note${value.length > LONG_NOTE ? ' long' : ''}`} rows={1} maxLength={TEAM_NOTE_MAX} placeholder="add a team note…"
        aria-label={`Team ${team + 1} note`} value={value} onChange={e => onChange(team, e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} />
      {value.length >= COUNT_FROM && <span className={`note-count${value.length >= TEAM_NOTE_MAX ? ' full' : ''}`} aria-live="polite">{value.length}/{TEAM_NOTE_MAX}</span>}
    </div>
  )
}

/** The team's name: click to rename (Enter or leaving the field saves, Escape cancels, blank = "Team N"). */
function TeamName({ plan, team, onRename }: { plan: Plan; team: number; onRename: (team: number, name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const n = team + 1
  if (draft === null) {
    return (
      <button type="button" className="team-name-btn" aria-label={`Rename team ${n}`} title="Click to rename"
        onClick={() => setDraft(plan.teamNames?.[team] ?? '')}>{teamName(plan, team)}</button>
    )
  }
  const save = () => { onRename(team, draft); setDraft(null) }
  return (
    <input className="team-name-input" aria-label={`Team ${n} name`} autoFocus maxLength={TEAM_NAME_MAX}
      placeholder={`Team ${n}`} value={draft} onChange={e => setDraft(e.target.value)} onBlur={save}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); save() }
        if (e.key === 'Escape') { e.preventDefault(); setDraft(null) }
      }} />
  )
}

/** The team boxes on the Roster tab: select a box, tap a spot to take its character out. */
export default function TeamBoxes({ plan, period, catalog, owned, notOwned, cones, onCone, onEidolon, onFriendEidolon, onPlanCone, onTrialCopy, selected, onSelect, onRemove, onRename, onTeamNote, badge }: Props) {
  return (
    <div className="team-boxes">
      {plan.teams.map((box, t) => {
        const n = t + 1
        const on = selected === t
        return (
          <div key={t} role="group" aria-label={`Team ${n}`} className={`team-box card${on ? ' selected' : ''}`}
            onClick={e => { if (!(e.target as HTMLElement).closest('.spot, button, input, textarea')) onSelect(on ? null : t) }}>
            <div className="team-head-row">
              <TeamName plan={plan} team={t} onRename={onRename} />
              <button type="button" className="team-head" aria-pressed={on} aria-label={`Select team ${n}`}
                onClick={() => onSelect(on ? null : t)}>
                <span className="muted">{box.filter(Boolean).length}/{box.length}</span>
              </button>
            </div>
            <div className="team-body">
            <div className="spots">
              {box.map((id, s) => {
                if (!id) return <Spot key={s} team={t} spot={s} charId={null}><div role="button" tabIndex={-1} className="spot empty" aria-label={`Team ${n} spot ${s + 1}, empty`} onClick={() => onSelect(t)} /></Spot>
                const c = catalog.get(id)
                const name = c?.name ?? `Unknown character (id ${id})`
                // Happens when the bans change after the character was placed (Custom bans).
                const elig = eligibility(id, period, catalog)
                const cone = coneFor(plan, owned, cones, id, period)
                const trial = showTrial(period, owned, id, plan)
                const setE = plan.friend === id ? onFriendEidolon : !trial && id in owned && onEidolon ? (e: number | null) => onEidolon(id, e) : undefined
                const setCone = conesInPlan(plan, owned, id, period) ? onPlanCone : onCone
                const banned = c && !elig.ok ? elig.reason : undefined
                return (
                  <Spot key={s} team={t} spot={s} charId={id}><Portrait id={id} char={c} size={48} role="button" tabIndex={0} className="spot"
                    aria-label={`Team ${n} spot ${s + 1}: ${name}${banned ? ` · ${banned}` : ''}`}
                    dimmed={!!banned} warning={banned}
                    trial={trial} friend={plan.friend === id}
                    fortune={period.fortune.includes(id)} fairwind={period.fairwind.includes(id)}
                    notOwned={notOwned(id)} eidolon={setE ? undefined : eidolonFor(plan, owned, id, period)}
                    conePicker={<ConePicker name={name} path={c?.path} value={cone} onChange={next => setCone(id, next)}
                      eidolon={setE && { value: eidolonFor(plan, owned, id, period), onChange: setE, askUnknown: plan.friend === id }}
                      copy={period.trials.includes(id) && id in owned && plan.friend !== id ? { trial, onSwitch: t => onTrialCopy(id, t) } : undefined} />}
                    onClick={() => onRemove(id)}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRemove(id) } }}>{badge?.(id)}</Portrait></Spot>
                )
              })}
            </div>
            <TeamNote team={t} value={teamNote(plan, t)} onChange={onTeamNote} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
