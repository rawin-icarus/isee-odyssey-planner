import type { Catalog, Character, Period } from '../data/types'
import type { Plan } from '../plan/plan'
import { eligibility } from './eligibility'

const byRarityThenName = (a: Character, b: Character) => b.rarity - a.rarity || a.name.localeCompare(b.name)

/**
 * The Overview's bench: owned characters in no team, minus anyone banned this period
 * (Fairwind and trials skip the ban, as everywhere else). Previews and unknown ids are skipped.
 */
export function benchOf(plan: Plan, period: Period, catalog: Catalog, ownedIds: Set<string>): Character[] {
  const inTeam = new Set(plan.teams.flat())
  return [...ownedIds]
    .filter(id => !inTeam.has(id) && eligibility(id, period, catalog).ok)
    .map(id => catalog.get(id))
    .filter((c): c is Character => !!c && !c.preview)
    .sort(byRarityThenName)
}
