import type { Element } from './types'
import generated from './enemies.json'

/** An enemy players can pick in Custom. Only ones that have run in an endgame mode: see UPDATING.md §3. */
export interface ListedEnemy {
  /** Saved in plans and links: never change it. */
  id: string
  kind: 'elite' | 'boss'
  name: string
  /** What players call it, shown on stage cards. */
  short?: string
  /** Other forms and nicknames, for search only. */
  also?: string[]
  icon: string
  weaknesses: Element[]
  resistances: Partial<Record<Element, number>>
}

export const enemies = new Map((generated as ListedEnemy[]).map(e => [e.id, e]))
export const UNKNOWN_ICON = 'unknown.svg'

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** A search looks in both kinds, so a name is found whichever tab is open. */
export function findEnemies(kind: ListedEnemy['kind'], weak: Element | null, query: string): ListedEnemy[] {
  const q = plain(query)
  return [...enemies.values()].filter(e =>
    (!weak || e.weaknesses.includes(weak)) &&
    (q ? [e.name, e.short ?? '', ...(e.also ?? [])].some(n => plain(n).includes(q)) : e.kind === kind))
}
