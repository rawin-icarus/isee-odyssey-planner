import type { Catalog, DifficultyLayout, Period } from '../data/types'
import type { Plan } from '../plan/plan'
import { eligibility } from './eligibility'
import { OK, fail, type Result } from './result'

export function layoutOf(plan: Plan, period: Period): DifficultyLayout {
  const layout = period.difficulties[plan.difficulty]
  if (!layout) throw new Error(`Period ${period.id} has no difficulty ${plan.difficulty}`)
  return layout
}

export function rosterPool(owned: Set<string>, period: Period): string[] {
  return [...new Set([...period.trials, ...owned])]
}

export function rosterMembers(plan: Plan): string[] {
  return plan.friend ? [...plan.roster, plan.friend] : [...plan.roster]
}

export function rosterCount(plan: Plan, period: Period): number {
  const trials = period.rules.trialsCountTowardRoster ? 0
    : plan.roster.filter(id => period.trials.includes(id) && !plan.ownTrials?.includes(id)).length
  const friend = plan.friend && period.rules.friendCountsTowardRoster ? 1 : 0
  return plan.roster.length - trials + friend
}

const full = (plan: Plan, period: Period) => {
  const max = layoutOf(plan, period).roster
  return fail(`Roster full (${max}/${max})`)
}

/** `asOwn`: add your own copy of a trial character (must be owned, counts like any owned character). */
export function canAddToRoster(plan: Plan, period: Period, charId: string, owned: Set<string>, catalog: Catalog, asOwn = false): Result {
  if (plan.roster.includes(charId)) return OK
  if (plan.friend === charId) return fail('Already your friend pick')
  const isTrial = period.trials.includes(charId) && !asOwn
  if (!isTrial && !owned.has(charId)) return fail('Not owned')
  const elig = eligibility(charId, period, catalog)
  if (!elig.ok) return elig
  const counts = isTrial ? period.rules.trialsCountTowardRoster : true
  if (counts && rosterCount(plan, period) >= layoutOf(plan, period).roster) return full(plan, period)
  return OK
}

/** Why an upcoming character can't be the friend pick (the rule here, and the problem check for old links). */
export const notOutMessage = (name: string, patch: string) => `${name} isn't out until ${patch}, so no friend can lend them yet`

export function canSetFriend(plan: Plan, period: Period, charId: string, catalog: Catalog): Result {
  const char = catalog.get(charId)
  if (!char) return fail('Unknown character')
  if (char.preview) return fail(notOutMessage(char.name, char.preview))
  if (plan.roster.includes(charId)) return fail('Already in your roster')
  if (period.rules.friendObeysRules) {
    const elig = eligibility(charId, period, catalog)
    if (!elig.ok) return elig
  }
  if (period.rules.friendCountsTowardRoster && !plan.friend && rosterCount(plan, period) >= layoutOf(plan, period).roster) {
    return full(plan, period)
  }
  return OK
}
