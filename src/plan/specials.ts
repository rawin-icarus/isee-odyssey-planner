import type { Period } from '../data/types'

/** The period's lists a player can change in Custom. */
export const SPECIAL_KINDS = ['trials', 'fortune', 'fairwind'] as const
export type SpecialKind = (typeof SPECIAL_KINDS)[number]
/** The player's own lists of character ids. Only the lists they changed, and only on a custom plan. */
export type Specials = Partial<Record<SpecialKind, string[]>>

/** Reads saved, shared or edited lists, each at most as long as the real period's. Undefined when none differs from the real one. */
export function readSpecials(raw: unknown, base: Period): Specials | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out = SPECIAL_KINDS.flatMap(kind => {
    const list = (raw as Record<string, unknown>)[kind]
    if (!Array.isArray(list)) return []
    const ids = [...new Set(list.filter((id): id is string => typeof id === 'string' && !!id))].slice(0, base[kind].length)
    return ids.length === base[kind].length && ids.every(id => base[kind].includes(id)) ? [] : [[kind, ids] as const]
  })
  return out.length ? Object.fromEntries(out) : undefined
}
