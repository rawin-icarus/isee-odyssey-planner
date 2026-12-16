import type { Catalog, Period } from '../data/types'
import { OK, fail, type Result } from './result'

/** Trials and Fairwind Sailmates are always eligible; everyone else must avoid the period's bans. */
export function eligibility(charId: string, period: Period, catalog: Catalog): Result {
  const c = catalog.get(charId)
  if (!c) return fail('Unknown character')
  if (period.trials.includes(charId) || period.fairwind.includes(charId)) return OK
  if (period.bannedElements.includes(c.element)) return fail(`${c.element} is banned`)
  if (period.bannedPaths.includes(c.path)) return fail(`${c.path} is banned`)
  return OK
}
