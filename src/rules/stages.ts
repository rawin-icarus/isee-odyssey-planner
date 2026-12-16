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
