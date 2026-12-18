import type { Catalog, Character } from './types'

/**
 * The game treats every Trailblazer card (each path, both genders) as one character.
 * Released Trailblazers have numeric ids: odd = male, even = female (8001 Destruction ♂, 8002 Destruction ♀, ...).
 */
export const isTrailblazer = (c: Character | undefined): boolean => !!c && c.name.startsWith('Trailblazer (')

const released = (c: Character) => isTrailblazer(c) && !c.preview && /^\d+$/.test(c.id)
const male = (id: string) => Number(id) % 2 === 1

/** Released Trailblazer paths of one gender, by id. The upcoming Finality card is never one of them. */
export function releasedPaths(catalog: Catalog, isMale: boolean): Character[] {
  return [...catalog.values()].filter(c => released(c) && male(c.id) === isMale).sort((a, b) => Number(a.id) - Number(b.id))
}

/** The gender you play: the lowest owned released Trailblazer decides. null = you own none. */
export function tbIsMale(owned: Set<string>, catalog: Catalog): boolean | null {
  const mine = [...owned].filter(id => { const c = catalog.get(id); return !!c && released(c) }).sort((a, b) => Number(a) - Number(b))
  return mine.length ? male(mine[0]) : null
}

/** Paths unlock through the story, so owning one Trailblazer means owning every released path. A new set. */
export function withTrailblazers(owned: Set<string>, catalog: Catalog): Set<string> {
  const out = new Set(owned)
  const isMale = tbIsMale(owned, catalog)
  if (isMale !== null) for (const c of releasedPaths(catalog, isMale)) out.add(c.id)
  return out
}
