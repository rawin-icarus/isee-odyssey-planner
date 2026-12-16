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

/** Copies stage `from`'s team into stage `to`, replacing what was there. Each character is checked as if placed one by one. */
export function copyTeam(plan: Plan, period: Period, catalog: Catalog, from: string, to: string): CopyResult {
  const target = layoutOf(plan, period).stages.find(s => s.id === to)
  const team = plan.slots[from] ?? []
  if (!target || from === to) return { ok: false, reason: 'Pick a different stage' }
  if (!team.some(Boolean)) return { ok: false, reason: 'That stage has no team' }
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
