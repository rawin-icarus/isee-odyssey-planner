import type { Catalog, Character, Period } from '../data/types'
import { multiPathName } from '../data/multiPath'
import type { Plan } from '../plan/plan'
import { eligibility } from './eligibility'

export const byRarityThenName = (a: Character, b: Character) => b.rarity - a.rarity || a.name.localeCompare(b.name)

/**
 * The Overview's bench: owned characters in no team, minus anyone banned this period
 * (Fairwind and trials skip the ban, as everywhere else). Previews and unknown ids are skipped.
 * A character with several paths is one character: shown once, or not at all when any path is in a team.
 */
export function benchOf(plan: Plan, period: Period, catalog: Catalog, ownedIds: Set<string>): Character[] {
  const nameOf = (id: string) => multiPathName(catalog.get(id)) ?? id
  const seen = new Set(plan.teams.flat().map(id => id && nameOf(id)))
  return [...ownedIds]
    .filter(id => eligibility(id, period, catalog).ok)
    .map(id => catalog.get(id))
    .filter((c): c is Character => !!c && !c.preview)
    .filter(c => !seen.has(nameOf(c.id)) && !!seen.add(nameOf(c.id)))
    .sort(byRarityThenName)
}
