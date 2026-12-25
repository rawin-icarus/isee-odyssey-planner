import type { Catalog, Period } from '../data/types'
import type { Plan } from '../plan/plan'
import { eligibility } from './eligibility'
import { MULTI_PATH, multiPathName } from '../data/multiPath'
import { layoutOf, notOutMessage, onlyOne, rosterCount, rosterMembers } from './roster'
import { timesUsed } from './stages'

export type ProblemKind = 'unknown' | 'banned' | 'overUse' | 'notInRoster' | 'rosterOver' | 'notOwned' | 'notOut' | 'twoPaths'
export interface Problem { kind: ProblemKind; charId?: string; stageId?: string; message: string }

/** Pure: reports what breaks the current rules. Never changes the plan. */
export function findProblems(plan: Plan, period: Period, catalog: Catalog, owned?: Set<string>): Problem[] {
  const out: Problem[] = []
  const layout = layoutOf(plan, period)
  const members = rosterMembers(plan)
  const placed = Object.values(plan.slots).flat().filter((id): id is string => !!id)
  const everyone = [...new Set([...members, ...placed])]

  for (const id of everyone) {
    if (!catalog.has(id)) { out.push({ kind: 'unknown', charId: id, message: `Character not in data (id ${id})` }); continue }
    const elig = eligibility(id, period, catalog)
    if (!elig.ok) out.push({ kind: 'banned', charId: id, message: elig.reason })
    const used = timesUsed(plan, period, id)
    if (used > layout.maxUses) out.push({ kind: 'overUse', charId: id, message: `Used ${used} times (max ${layout.maxUses})` })
  }
  for (const [stageId, arr] of Object.entries(plan.slots)) {
    for (const id of arr) if (id && !members.includes(id)) out.push({ kind: 'notInRoster', charId: id, stageId, message: 'Not in your roster' })
  }
  const friend = plan.friend ? catalog.get(plan.friend) : undefined
  if (friend?.preview) out.push({ kind: 'notOut', charId: friend.id, message: notOutMessage(friend.name, friend.preview) })
  for (const name of MULTI_PATH) {
    for (const id of members.filter(id => multiPathName(catalog.get(id)) === name).slice(1)) out.push({ kind: 'twoPaths', charId: id, message: onlyOne(name) })
  }
  const count = rosterCount(plan, period)
  if (count > layout.roster) out.push({ kind: 'rosterOver', message: `Roster has ${count} (max ${layout.roster})` })
  if (owned) {
    for (const id of plan.roster) {
      if (!period.trials.includes(id) && !owned.has(id)) out.push({ kind: 'notOwned', charId: id, message: "You don't own this character" })
    }
  }
  return out
}

/** In the plan although the bans say no (they changed after the character was placed): shown greyed out. */
export const isBanned = (problems: Problem[], charId: string): boolean => problems.some(p => p.kind === 'banned' && p.charId === charId)

/** Breaks a rule. Only not owned doesn't count: it is listed apart from the problems. */
export const hasProblem = (problems: Problem[], charId: string): boolean => problems.some(p => p.charId === charId && p.kind !== 'notOwned')

export function problemsFor(problems: Problem[], charId: string, stageId?: string): Problem[] {
  return problems.filter(p => p.charId === charId && (!p.stageId || p.stageId === stageId))
}
