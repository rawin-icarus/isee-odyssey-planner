import type { Catalog, Period, Stage } from '../data/types'
import type { Plan } from '../plan/plan'
import { eligibility } from './eligibility'
import { OK, fail, type Result } from './result'
import { layoutOf, rosterMembers } from './roster'

export interface SlotRef { stageId: string; slot: number }

export function playedStages(stages: Stage[], route: Record<string, string>): Stage[] {
  const firstOfGroup = new Map<string, string>()
  for (const s of stages) if (s.routeGroup && !firstOfGroup.has(s.routeGroup)) firstOfGroup.set(s.routeGroup, s.id)
  return stages.filter(s => !s.routeGroup || (route[s.routeGroup] ?? firstOfGroup.get(s.routeGroup)) === s.id)
}

export function isPlayed(stageId: string, plan: Plan, period: Period): boolean {
  return playedStages(layoutOf(plan, period).stages, plan.route).some(s => s.id === stageId)
}

export function useCount(plan: Plan, period: Period, charId: string): number {
  return playedStages(layoutOf(plan, period).stages, plan.route)
    .reduce((n, s) => n + (plan.slots[s.id] ?? []).filter(id => id === charId).length, 0)
}

export function usesLeft(plan: Plan, period: Period, charId: string): number {
  return layoutOf(plan, period).maxUses - useCount(plan, period, charId)
}

export function canPlace(plan: Plan, period: Period, catalog: Catalog, target: SlotRef, charId: string, from?: SlotRef): Result {
  if (!rosterMembers(plan).includes(charId)) return fail('Not in your roster')
  const elig = eligibility(charId, period, catalog)
  if (!elig.ok) return elig
  const slots = plan.slots[target.stageId] ?? []
  const dup = slots.some((id, i) => id === charId && i !== target.slot && !(from?.stageId === target.stageId && from.slot === i))
  if (dup) return fail('Already in this stage')
  if (isPlayed(target.stageId, plan, period)) {
    let used = useCount(plan, period, charId)
    if (from && plan.slots[from.stageId]?.[from.slot] === charId && isPlayed(from.stageId, plan, period)) used -= 1
    if (slots[target.slot] === charId) used -= 1
    if (used >= layoutOf(plan, period).maxUses) return fail('No uses left')
  }
  return OK
}

export function planStatus(plan: Plan, period: Period) {
  const played = playedStages(layoutOf(plan, period).stages, plan.route)
  let filled = 0
  let emptySlots = 0
  for (const s of played) {
    const arr = plan.slots[s.id] ?? []
    const empty = Array.from({ length: s.slots }, (_, i) => arr[i] ?? null).filter(x => x === null).length
    emptySlots += empty
    if (empty === 0) filled += 1
  }
  const unused = rosterMembers(plan).filter(id => useCount(plan, period, id) === 0)
  return { filled, total: played.length, emptySlots, unused }
}

export type CopyResult = { ok: true; plan: Plan } | { ok: false; reason: string; charId?: string }

/** Puts `team` into stage `to` (replacing it), checking each character as if placed one by one. */
function placeTeam(plan: Plan, period: Period, catalog: Catalog, team: (string | null)[], to: string): CopyResult {
  const target = layoutOf(plan, period).stages.find(s => s.id === to)
  if (!target) return { ok: false, reason: 'Pick a different stage' }
  let next: Plan = { ...plan, slots: { ...plan.slots, [to]: Array(target.slots).fill(null) } }
  for (let i = 0; i < Math.min(team.length, target.slots); i++) {
    const charId = team[i]
    if (!charId) continue
    const r = canPlace(next, period, catalog, { stageId: to, slot: i }, charId)
    if (!r.ok) return { ok: false, reason: r.reason, charId }
    const arr = [...next.slots[to]]
    arr[i] = charId
    next = { ...next, slots: { ...next.slots, [to]: arr } }
  }
  return { ok: true, plan: next }
}

export type PartialResult =
  | { ok: true; plan: Plan; skipped: { charId: string; reason: string }[] }
  | { ok: false; reason: string }

/** Puts `team` into stage `to` (replacing it). Members who break a rule are skipped and their slot left empty. */
export function placeTeamPartial(plan: Plan, period: Period, catalog: Catalog, team: (string | null)[], to: string): PartialResult {
  const target = layoutOf(plan, period).stages.find(s => s.id === to)
  if (!target) return { ok: false, reason: 'Pick a different stage' }
  let next: Plan = { ...plan, slots: { ...plan.slots, [to]: Array(target.slots).fill(null) } }
  const skipped: { charId: string; reason: string }[] = []
  for (let i = 0; i < Math.min(team.length, target.slots); i++) {
    const charId = team[i]
    if (!charId) continue
    const r = canPlace(next, period, catalog, { stageId: to, slot: i }, charId)
    if (!r.ok) { skipped.push({ charId, reason: r.reason }); continue }
    const arr = [...next.slots[to]]
    arr[i] = charId
    next = { ...next, slots: { ...next.slots, [to]: arr } }
  }
  return { ok: true, plan: next, skipped }
}

const teamOf = (plan: Plan, id: string) => plan.slots[id] ?? []

/** Copies stage `from`'s team into stage `to`, replacing what was there. */
export function copyTeam(plan: Plan, period: Period, catalog: Catalog, from: string, to: string): CopyResult {
  if (from === to) return { ok: false, reason: 'Pick a different stage' }
  if (!teamOf(plan, from).some(Boolean)) return { ok: false, reason: 'That stage has no team' }
  return placeTeam(plan, period, catalog, teamOf(plan, from), to)
}

/** Moves stage `from`'s team into stage `to`: the source is emptied, the target replaced. */
export function moveTeam(plan: Plan, period: Period, catalog: Catalog, from: string, to: string): CopyResult {
  if (from === to) return { ok: false, reason: 'Pick a different stage' }
  const team = teamOf(plan, from)
  if (!team.some(Boolean)) return { ok: false, reason: 'That stage has no team' }
  const emptied: Plan = { ...plan, slots: { ...plan.slots, [from]: team.map(() => null) } }
  return placeTeam(emptied, period, catalog, team, to)
}

/** Swaps the teams of stages `from` and `to`. */
export function swapTeams(plan: Plan, period: Period, catalog: Catalog, from: string, to: string): CopyResult {
  if (from === to) return { ok: false, reason: 'Pick a different stage' }
  const a = teamOf(plan, from)
  const b = teamOf(plan, to)
  const emptied: Plan = { ...plan, slots: { ...plan.slots, [from]: a.map(() => null), [to]: b.map(() => null) } }
  const r = placeTeam(emptied, period, catalog, a, to)
  return r.ok ? placeTeam(r.plan, period, catalog, b, from) : r
}

/** Dropping a team on another stage: swap with the team there; on an empty stage, copy it if everyone has a use left, otherwise move it. */
export function dropTeam(plan: Plan, period: Period, catalog: Catalog, from: string, to: string): (CopyResult & { kind?: 'copy' | 'move' | 'swap' }) {
  if (from !== to && teamOf(plan, from).some(Boolean) && teamOf(plan, to).some(Boolean)) {
    const w = swapTeams(plan, period, catalog, from, to)
    return w.ok ? { ...w, kind: 'swap' } : w
  }
  const c = copyTeam(plan, period, catalog, from, to)
  if (c.ok) return { ...c, kind: 'copy' }
  if (c.reason !== 'No uses left') return c
  const m = moveTeam(plan, period, catalog, from, to)
  return m.ok ? { ...m, kind: 'move' } : m
}
