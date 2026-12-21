import type { Path } from './types'
import generated from './lightcones.json'

export interface LightCone { id: string; name: string; rarity: 3 | 4 | 5; path: Path }

export const lightCones = new Map((generated as LightCone[]).map(c => [c.id, c]))
export const coneIcon = (id: string) => `/icons/light-cones/${id}.png`

/** 5★ first, then newest (the game's ids grow over time). */
export const conesOfPath = (path: Path): LightCone[] =>
  [...lightCones.values()].filter(c => c.path === path).sort((a, b) => b.rarity - a.rarity || Number(b.id) - Number(a.id))
