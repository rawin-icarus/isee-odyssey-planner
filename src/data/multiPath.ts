import type { Catalog, Character } from './types'

/**
 * Characters the game treats as one with several paths. Each path is its own card in the data, named "Name (Path)".
 * Released Trailblazers have numeric ids: odd = male, even = female (8001 Destruction ♂, 8002 Destruction ♀, ...).
 */
export const MULTI_PATH = ['Trailblazer', 'March 7th']

/** The name without its path, or null for a character with one path. */
export const multiPathName = (c: Character | undefined): string | null => MULTI_PATH.find(n => c?.name.startsWith(`${n} (`)) ?? null

const male = (id: string) => Number(id) % 2 === 1
/** Same character to the game, except that a Trailblazer keeps their gender. */
const samePerson = (a: Character, b: Character) => {
  const name = multiPathName(a)
  return !!name && name === multiPathName(b) && (name !== 'Trailblazer' || male(a.id) === male(b.id))
}
const released = (c: Character) => !c.preview && /^\d+$/.test(c.id)
const byId = (a: Character, b: Character) => Number(a.id) - Number(b.id)

/** The released paths `c` can switch to, itself included, by id. The upcoming Finality card is never one of them. */
export const pathsOf = (catalog: Catalog, c: Character): Character[] =>
  [...catalog.values()].filter(x => released(x) && samePerson(c, x)).sort(byId)

const lowestOwned = (owned: Set<string>, catalog: Catalog, name: string): Character | undefined =>
  [...owned].map(id => catalog.get(id)).filter((c): c is Character => !!c && released(c) && multiPathName(c) === name).sort(byId)[0]

/** Every released path of `name` you can play: paths unlock through the story, so owning one means owning all. [] = you own none. */
export function ownedPaths(owned: Set<string>, catalog: Catalog, name: string): Character[] {
  const mine = lowestOwned(owned, catalog, name)
  return mine ? pathsOf(catalog, mine) : []
}

/** The gender you play: the lowest owned released Trailblazer decides. null = you own none. */
export function tbIsMale(owned: Set<string>, catalog: Catalog): boolean | null {
  const mine = lowestOwned(owned, catalog, 'Trailblazer')
  return mine ? male(mine.id) : null
}

/** Your owned ids plus the other paths of those characters. A new set. */
export const withAllPaths = (owned: Set<string>, catalog: Catalog): Set<string> =>
  new Set([...owned, ...MULTI_PATH.flatMap(name => ownedPaths(owned, catalog, name).map(c => c.id))])

/** `id` isn't in the file, but another path of the same character is: the file says nothing about this one. */
export function isOtherPath(id: string, file: Record<string, unknown>, catalog: Catalog): boolean {
  const c = catalog.get(id)
  return !!c && !(id in file) && pathsOf(catalog, c).some(p => p.id in file)
}

/** How many characters these ids are, however many of their paths are listed. */
export const countCharacters = (ids: string[], catalog: Catalog): number =>
  new Set(ids.map(id => multiPathName(catalog.get(id)) ?? id)).size
