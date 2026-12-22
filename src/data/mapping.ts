import { MULTI_PATH } from './multiPath'
import type { Character, Element, Path } from './types'

export interface RawSrrCharacter {
  id: string
  name: string
  rarity: number
  path: string
  element: string
  icon: string
}

export const PATH_MAP: Record<string, Path> = {
  Warrior: 'Destruction', Rogue: 'The Hunt', Mage: 'Erudition', Shaman: 'Harmony', Warlock: 'Nihility',
  Knight: 'Preservation', Priest: 'Abundance', Memory: 'Remembrance', Elation: 'Elation',
}
export const ELEMENT_MAP: Record<string, Element> = {
  Physical: 'Physical', Fire: 'Fire', Ice: 'Ice', Thunder: 'Lightning', Wind: 'Wind', Quantum: 'Quantum', Imaginary: 'Imaginary',
}

export function mapCharacter(raw: RawSrrCharacter): Character {
  const path = PATH_MAP[raw.path]
  if (!path) throw new Error(`Unknown path: ${raw.path}`)
  const element = ELEMENT_MAP[raw.element]
  if (!element) throw new Error(`Unknown element: ${raw.element}`)
  const base = raw.name === '{NICKNAME}' ? 'Trailblazer' : raw.name
  const name = MULTI_PATH.includes(base) ? `${base} (${path})` : base
  return { id: raw.id, name, rarity: raw.rarity === 4 ? 4 : 5, path, element, icon: `/icons/characters/${raw.id}.png` }
}

export function mergeCatalog(generated: Character[], manual: Character[]): Character[] {
  const byId = new Map(generated.map(c => [c.id, c]))
  for (const c of manual) byId.set(c.id, c)
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
}
