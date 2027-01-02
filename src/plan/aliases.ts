import { tbIsMale } from '../data/multiPath'
import type { Catalog } from '../data/types'
import { renameCones } from './cones'
import { rosterFromTeams } from '../rules/teams'
import { settleStages, type Plan } from './plan'
import type { OwnedMap } from './storage'
import { renameInSwaps } from './swaps'

/**
 * Temporary preview id → the game's real id. Filled in when the patch lands and the real
 * characters arrive from StarRailRes, so plans and links made during the preview keep working.
 * A Trailblazer has two real ids, one per gender: give both.
 */
export type Aliases = Record<string, string | { male: string; female: string }>
export const ALIASES: Aliases = { 'pre-ellen': '1514', 'pre-astra': '1515' }

/** The aliases for one box: a Trailblazer becomes the gender they already play (male when they own none). */
export function aliasesFor(owned: OwnedMap | null, catalog: Catalog, aliases: Aliases): Record<string, string> {
  const female = tbIsMale(new Set(Object.keys(owned ?? {})), catalog) === false
  return Object.fromEntries(Object.entries(aliases).map(([id, real]) =>
    [id, typeof real === 'string' ? real : female ? real.female : real.male]))
}

/**
 * Swaps temporary ids for real ones in a plan and its owned list. A swapped character that is in a
 * team as your own pick is added to owned (Eidolon unknown): you planned with them, so you keep them.
 * The friend pick and a trial version are borrowed, so they are never added. Returns the inputs untouched when nothing matched.
 */
export function migrateAliases(plan: Plan, owned: OwnedMap | null, aliases: Record<string, string>):
  { plan: Plan; owned: OwnedMap | null; changed: boolean } {
  const inPlan = [...plan.teams.flat(), plan.friend, ...(plan.ownTrials ?? []), ...Object.values(plan.specials ?? {}).flat()].some(id => id && id in aliases)
  const inOwned = Object.keys(owned ?? {}).some(id => id in aliases)
  if (!inPlan && !inOwned) return { plan, owned, changed: false }

  const swap = (id: string) => aliases[id] ?? id
  const present = new Set(plan.teams.flat().filter((id): id is string => !!id && !(id in aliases)))
  const swapped: string[] = []
  const teams = plan.teams.map(box => box.map(id => {
    if (!id || !(id in aliases)) return id
    const real = aliases[id]
    if (present.has(real)) return null
    present.add(real)
    if (!plan.specials?.trials?.includes(id) || plan.ownTrials?.includes(id)) swapped.push(real)
    return real
  }))
  const friend = plan.friend ? swap(plan.friend) : null
  const ownTrials = plan.ownTrials?.map(swap)
  const specials = plan.specials && Object.fromEntries(Object.entries(plan.specials).map(([kind, ids]) => [kind, [...new Set(ids.map(swap))]]))
  const next: Plan = { ...plan, teams, friend, roster: rosterFromTeams(teams, friend), ...(ownTrials ? { ownTrials } : {}), ...(specials ? { specials } : {}), ...(plan.cones ? { cones: renameCones(plan.cones, aliases) } : {}), stageSwaps: renameInSwaps(plan.stageSwaps, swap) }

  let box: OwnedMap | null = owned && Object.fromEntries(Object.entries(owned).map(([id, e]) => [swap(id), e]))
  for (const id of swapped) {
    if (id === friend || (box && id in box)) continue
    box = { ...(box ?? {}), [id]: null }
  }
  return { plan: settleStages(next), owned: box, changed: true }
}
