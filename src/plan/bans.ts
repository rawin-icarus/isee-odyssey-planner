import { ELEMENTS, PATHS, type Element, type Path, type Period } from '../data/types'

/** A player's own bans. A plan that has these is a custom plan, even when both lists are empty. */
export interface Bans { elements: Element[]; paths: Path[] }

/** The "Custom bans" entry in the period dropdown. */
export const CUSTOM_ID = 'custom'

/** Reads saved or shared bans: unknown names and repeats are dropped. Undefined when there are none. */
export function readBans(raw: unknown): Bans | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const { elements, paths } = raw as { elements?: unknown; paths?: unknown }
  const pick = <T extends string>(all: T[], list: unknown) => all.filter(x => Array.isArray(list) && list.includes(x))
  return { elements: pick(ELEMENTS, elements), paths: pick(PATHS, paths) }
}

export const bansOf = (period: Period): Bans => ({ elements: period.bannedElements, paths: period.bannedPaths })

/** The period with custom bans swapped in. Stages, trials and Fairwind stay the period's own. */
export function withBans(period: Period, bans?: Bans): Period {
  if (!bans) return period
  return { ...period, name: 'Custom bans', status: 'custom', bannedElements: bans.elements, bannedPaths: bans.paths }
}
