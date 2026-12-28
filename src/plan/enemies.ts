import { enemies as listed, UNKNOWN_ICON } from '../data/enemies'
import { ELEMENTS, type Element, type Enemy, type Stage } from '../data/types'

/** A listed enemy's id, or a "?" enemy the player describes. */
export type CustomEnemy = string | { name: string; weaknesses: Element[] }
/** Stage id → the player's enemy. Only the stages they changed, and only on a custom plan. */
export type CustomEnemies = Record<string, CustomEnemy>

export const ENEMY_NAME_MAX = 40

function readEnemy(raw: unknown): CustomEnemy | undefined {
  if (typeof raw === 'string') return listed.has(raw) ? raw : undefined
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const { name, weaknesses } = raw as { name?: unknown; weaknesses?: unknown }
  return {
    // Not trimmed: this runs on every keystroke.
    name: typeof name === 'string' ? name.replace(/\s/g, ' ').slice(0, ENEMY_NAME_MAX) : '',
    weaknesses: Array.isArray(weaknesses) ? ELEMENTS.filter(e => weaknesses.includes(e)) : [],
  }
}

/** Reads saved, shared or edited enemies. Unknown stages and enemies are dropped; undefined when none are left. */
export function readEnemies(raw: unknown, stages: Stage[]): CustomEnemies | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out = stages.flatMap(({ id }) => {
    const enemy = readEnemy((raw as Record<string, unknown>)[id])
    return enemy === undefined ? [] : [[id, enemy] as const]
  })
  return out.length ? Object.fromEntries(out) : undefined
}

/** The enemy as the pages show it. */
export function toEnemy(custom: CustomEnemy): Enemy | undefined {
  if (typeof custom !== 'string') return { name: custom.name.trim() || 'Unknown enemy', icon: UNKNOWN_ICON, weaknesses: custom.weaknesses }
  const e = listed.get(custom)
  return e && { name: e.short ?? e.name, icon: e.icon, weaknesses: e.weaknesses, resistances: e.resistances }
}
