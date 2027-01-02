export type Element = 'Physical' | 'Fire' | 'Ice' | 'Lightning' | 'Wind' | 'Quantum' | 'Imaginary'
export type Path =
  | 'Destruction' | 'The Hunt' | 'Erudition' | 'Harmony' | 'Nihility'
  | 'Preservation' | 'Abundance' | 'Remembrance' | 'Elation' | 'Finality'

export const ELEMENTS: Element[] = ['Physical', 'Fire', 'Ice', 'Lightning', 'Wind', 'Quantum', 'Imaginary']
export const PATHS: Path[] = [
  'Destruction', 'The Hunt', 'Erudition', 'Harmony', 'Nihility', 'Preservation', 'Abundance', 'Remembrance', 'Elation', 'Finality',
]

export interface Character {
  id: string
  name: string
  rarity: 4 | 5
  element: Element
  path: Path
  /** `/icons/characters/${id}.png`; '' while there is no icon yet (the tile shows initials). */
  icon: string
  /** Patch the character arrives in (e.g. '4.8'). Until then everyone can plan with them; shown as a chip. */
  preview?: string
}

export type StageType = 'normal' | 'elite' | 'boss'
export interface Enemy {
  name: string
  /** filename inside /enemies/ */
  icon?: string
  weaknesses?: Element[]
  /** Damage resistance in percent, e.g. { Ice: 20 }. */
  resistances?: Partial<Record<Element, number>>
}
export interface Stage {
  id: string
  type: StageType
  slots: number
  routeGroup?: string
  enemy?: Enemy
}
export interface DifficultyLayout {
  roster: number
  maxUses: number
  stages: Stage[]
}
export interface PeriodRules {
  trialsCountTowardRoster: boolean
  friendCountsTowardRoster: boolean
  friendObeysRules: boolean
}
export interface Period {
  id: string
  name: string
  /** 'custom' is only set by withBans, never in a data file. */
  status: 'preview' | 'live' | 'custom'
  start: string | null
  end: string | null
  bannedElements: Element[]
  bannedPaths: Path[]
  trials: string[]
  fortune: string[]
  fairwind: string[]
  rules: PeriodRules
  /** Enemy weaknesses/resistances are the enemies' usual ones, not yet checked in this mode. The card says so. */
  enemyStatsUnconfirmed?: boolean
  /** The real period behind a custom one. Only set by withBans, never in a data file. */
  base?: Period
  difficulties: Record<string, DifficultyLayout>
}
export type Catalog = Map<string, Character>
