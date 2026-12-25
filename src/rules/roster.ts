import type { Catalog, DifficultyLayout, Period } from '../data/types'
import type { Plan } from '../plan/plan'
import { multiPathName } from '../data/multiPath'
import { canPlace } from './eligibility'
import { OK, fail, type Result } from './result'
import { EXTRA_BOXES, teamShape } from './teams'

/** The period's own layout, without the plan's extras. */
function baseLayout(plan: Plan, period: Period): DifficultyLayout {
  const layout = period.difficulties[plan.difficulty]
  if (!layout) throw new Error(`Period ${period.id} has no difficulty ${plan.difficulty}`)
  return layout
}

/** How many boxes are teams. Any after them are the extras. */
export const teamsIn = (plan: Plan, period: Period): number => teamShape(baseLayout(plan, period)).count
export const hasExtras = (plan: Plan, period: Period): boolean => plan.teams.length > teamsIn(plan, period)

/** The layout this plan is checked against: extras make the roster bigger. */
export function layoutOf(plan: Plan, period: Period): DifficultyLayout {
  const layout = baseLayout(plan, period)
  return hasExtras(plan, period) ? { ...layout, roster: layout.roster + EXTRA_BOXES * teamShape(layout).size } : layout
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

export const onlyOne = (name: string) => `Only one ${name} per roster`

/** Fails when another path of the same character (Trailblazer, March 7th) is already in the roster or the friend spot. */
function noOtherPath(plan: Plan, charId: string, catalog: Catalog): Result {
  const name = multiPathName(catalog.get(charId))
  return name && rosterMembers(plan).some(id => id !== charId && multiPathName(catalog.get(id)) === name) ? fail(onlyOne(name)) : OK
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
  const other = noOtherPath(plan, charId, catalog)
  if (!other.ok) return other
  const elig = canPlace(charId, period, catalog)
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
  const other = noOtherPath({ ...plan, friend: null }, charId, catalog)
  if (!other.ok) return other
  if (period.rules.friendObeysRules) {
    const elig = canPlace(charId, period, catalog)
    if (!elig.ok) return elig
  }
  if (period.rules.friendCountsTowardRoster && !plan.friend && rosterCount(plan, period) >= layoutOf(plan, period).roster) {
    return full(plan, period)
  }
  return OK
}
