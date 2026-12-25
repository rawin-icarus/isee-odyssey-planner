import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { Catalog, Character, Period } from '../../data/types'
import type { Plan } from '../../plan/plan'
import type { OwnedMap } from '../../plan/storage'
import { hasProblem, isBanned, problemsFor, type Problem } from '../../rules/problems'
import { rosterMembers, teamsIn } from '../../rules/roster'
import { usesLeft } from '../../rules/stages'
import Filters, { applyFilter, noFilter } from '../Filters'
import Portrait, { portraitLabel } from '../Portrait'
import { teamName } from '../../plan/plan'
import { POOL_DROP, extraDragId, poolTeamDragId, type ExtraDrag, type PoolTeamDrag } from './dnd'
import { eidolonFor, showTrial } from '../eidolon'

interface ItemProps {
  id: string; char: Character | undefined; period: Period; plan: Plan; owned: OwnedMap
  problems: Problem[]; faded?: boolean
}

/** A team member in the pool: shows uses left and warnings. Teams are placed whole, by their grip. */
function PoolItem({ id, char, period, plan, owned, problems, faded }: ItemProps) {
  const left = usesLeft(plan, period, id)
  const warning = problemsFor(problems, id).map(p => p.message).join(' · ') || undefined
  return (
    <div role="img" aria-label={portraitLabel(id, char, [`${left} uses left`, warning])}
      className={`pool-item${faded ? ' faded' : ''}${hasProblem(problems, id) ? ' has-problem' : ''}`}>
      <Portrait id={id} char={char} size={48} aria-hidden="true" role="presentation"
        usesLeft={left} usedUp={left <= 0} warning={warning} dimmed={isBanned(problems, id)}
        notOwned={problemsFor(problems, id).some(p => p.kind === 'notOwned')}
        trial={showTrial(period, owned, id, plan)} friend={plan.friend === id}
        fortune={period.fortune.includes(id)} fairwind={period.fairwind.includes(id)} eidolon={eidolonFor(plan, owned, id, period)} />
    </div>
  )
}

interface Props {
  period: Period; catalog: Catalog; plan: Plan; owned: OwnedMap; problems: Problem[]
  selectedTeam: number | null
  onTapTeam: (team: number) => void
  selectedExtra: string | null
  onTapExtra: (charId: string) => void
  /** Open as a picker for this stage: tapping a team row places that team there. */
  pickFor: { stageId: string; current: number | null } | null
  onPickTeam: (team: number) => void
  onCancelPick: () => void
}

/**
 * One team in the pool. Drag it from anywhere on the row onto a stage; the grip on the right (nearest the
 * stages) also takes a tap (then tap a stage) and the keyboard.
 */
function TeamRow({ team, label, filled, selected, onTap, picking, current, onPick, children }:
  { team: number; label: string; filled: boolean; selected: boolean; onTap: (team: number) => void
    picking: boolean; current: boolean; onPick: (team: number) => void; children: ReactNode }) {
  const data: PoolTeamDrag = { poolTeam: team }
  const { setNodeRef, setActivatorNodeRef, attributes, listeners } = useDraggable({ id: poolTeamDragId(team), data, disabled: !filled })
  // Enter on the grip is a tap, and so is Space while picking: only a plain Space lifts the team to drag it.
  const drag = listeners && { ...listeners, onKeyDown: (e: KeyboardEvent) => { if (!picking && e.key !== 'Enter') listeners.onKeyDown?.(e) } }
  return (
    <div ref={setNodeRef} {...(filled ? drag : {})} role="group" aria-label={label}
      onClick={picking && filled ? () => onPick(team) : undefined}
      className={`team-row${filled ? ' draggable' : ''}${selected ? ' selected' : ''}${picking && filled ? ' pickable' : ''}${current ? ' current' : ''}`}>
      <span className="team-row-name" aria-hidden title={label}>{label}</span>
      {children}
      {current && <span className="on-stage">On this stage</span>}
      {filled ? (
        <button type="button" ref={setActivatorNodeRef} {...attributes} className="team-handle" aria-pressed={selected}
          aria-label={`Place team ${team + 1}`} title="Drag the team onto a stage, or tap then tap a stage" onClick={() => { if (!picking) onTap(team) }}>
          <svg viewBox="0 0 10 16" aria-hidden><circle cx="3" cy="3" r="1.4" /><circle cx="7" cy="3" r="1.4" /><circle cx="3" cy="8" r="1.4" /><circle cx="7" cy="8" r="1.4" /><circle cx="3" cy="13" r="1.4" /><circle cx="7" cy="13" r="1.4" /></svg>
        </button>
      ) : <span className="team-handle off" aria-hidden />}
    </div>
  )
}

/** One of the extras: drag it onto a character in a stage, or tap it and then the character. */
function Extra({ id, name, selected, onTap, children }: { id: string; name: string; selected: boolean; onTap: () => void; children: ReactNode }) {
  const data: ExtraDrag = { extra: id }
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: extraDragId(id), data })
  // A finger swiping over it scrolls the drawer; hold, then drag, to lift it (the touch sensor).
  const grab = listeners && { ...listeners, onPointerDown: (e: PointerEvent) => { if (e.pointerType !== 'touch') listeners.onPointerDown?.(e) } }
  return (
    <button type="button" ref={setNodeRef} {...attributes} {...grab} className={`extra${selected ? ' selected' : ''}${isDragging ? ' dragging' : ''}`}
      aria-pressed={selected} aria-label={`Use ${name} on a stage`} onClick={onTap}>{children}</button>
  )
}

export default function Pool({ period, catalog, plan, owned, problems, selectedTeam, onTapTeam, selectedExtra, onTapExtra, pickFor, onPickTeam, onCancelPick }: Props) {
  const [filter, setFilter] = useState(noFilter)
  const [open, setOpen] = useState(false)
  const { setNodeRef, isOver } = useDroppable({ id: POOL_DROP })
  // Keyboard and screen readers: opening the picker goes to its teams, closing it goes back to the stage.
  const rows = useRef<HTMLDivElement>(null)
  const pickId = pickFor?.stageId
  useEffect(() => {
    if (!pickId) return
    const list = rows.current
    list?.querySelector('button')?.focus({ preventScroll: true })
    return () => {
      const at = document.activeElement
      if (at === document.body || list?.contains(at)) document.querySelector<HTMLElement>(`[id="stage-${pickId}"] .pick-stage`)?.focus({ preventScroll: true })
    }
  }, [pickId])
  const members = rosterMembers(plan)
  const known = members.map(id => catalog.get(id)).filter((c): c is Character => !!c)
  const shown = new Set(applyFilter(known, filter).map(c => c.id))
  const matches = (id: string) => !catalog.has(id) || shown.has(id)
  const teams = teamsIn(plan, period)
  const extras = plan.teams.slice(teams).flat().filter((id): id is string => !!id)
  const nameOf = (id: string) => catalog.get(id)?.name ?? id

  return (
    <section ref={setNodeRef} aria-label="Roster pool" className={`pool card${open || pickFor ? ' open' : ''}${isOver ? ' over' : ''}${pickFor ? ' picking' : ''}${extras.length ? ' has-extras' : ''}`}>
      <button type="button" className="drawer-handle" onClick={() => { if (pickFor) { onCancelPick(); setOpen(false) } else setOpen(o => !o) }}>
        {selectedExtra ? `Placing ${nameOf(selectedExtra)}` : 'Roster'} {open || pickFor ? '▼' : '▲'}
      </button>
      <div className="pool-body">
        {pickFor && (
          <div className="pick-banner" role="status">
            <span>Choose a team for Stage {pickFor.stageId}</span>
            <button type="button" className="btn" onClick={onCancelPick}>Cancel</button>
          </div>
        )}
        <Filters value={filter} onChange={setFilter} placeholder="Search your roster…" />
        {members.length === 0 && <p className="muted">Your roster is empty. Pick characters on the Roster tab first.</p>}
        <div className="team-rows" ref={rows}>
          {plan.teams.slice(0, teams).map((box, t) => (
            <TeamRow key={t} team={t} label={teamName(plan, t)} filled={box.some(Boolean)} selected={selectedTeam === t} onTap={onTapTeam}
              picking={!!pickFor} current={pickFor?.current === t} onPick={onPickTeam}>
              {box.map((id, s) => id
                ? <PoolItem key={s} id={id} char={catalog.get(id)} period={period} plan={plan} owned={owned}
                    problems={problems} faded={!matches(id)} />
                : <span key={s} className="pool-empty" aria-hidden />)}
            </TeamRow>
          ))}
        </div>
        {extras.length > 0 && !pickFor && (
          <div role="group" aria-label="Extras" className="pool-extras">
            <b>Extras</b>
            <div className="pool-extras-grid">
              {extras.map(id => (
                // On phones the open drawer covers the stages: close it so the character to replace can be tapped.
                <Extra key={id} id={id} name={nameOf(id)} selected={selectedExtra === id} onTap={() => { setOpen(false); onTapExtra(id) }}>
                  <PoolItem id={id} char={catalog.get(id)} period={period} plan={plan} owned={owned} problems={problems} faded={!matches(id)} />
                </Extra>
              ))}
            </div>
          </div>
        )}
        <div className="legend">
          <span><i className="lg fortune">▲</i>Fortune (buffed)</span>
          <span><i className="lg fairwind">▲</i>Fairwind (ignores ban)</span>
          <span>Number = uses left · T trial · F friend · ⋮⋮ places the whole team</span>
        </div>
      </div>
    </section>
  )
}
