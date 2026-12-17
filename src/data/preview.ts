import type { Catalog } from './types'

/** The owned ids plus every preview character: before their patch, everyone can plan with them. A new set. */
export function withPreview(ids: Set<string>, catalog: Catalog): Set<string> {
  const out = new Set(ids)
  for (const c of catalog.values()) if (c.preview) out.add(c.id)
  return out
}

/** Tile text when a character has no icon yet: first letter of the first two words. */
export const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('')
