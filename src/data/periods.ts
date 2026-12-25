import type { Period } from './types'

const modules = import.meta.glob<{ default: Period }>('./periods/*.json', { eager: true })
/** p10 after p9: plain sort() would put it right after p1. */
export const byNumber = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })
export const periods: Period[] = Object.keys(modules).sort(byNumber).map(k => modules[k].default)

/** today: YYYY-MM-DD. ISO dates compare correctly as strings. */
export function pickDefaultPeriod(list: Period[], today: string): Period {
  // The newest one that has started; without an end date it runs until the next one starts.
  const latest = list.findLast(p => p.start && p.start <= today)
  if (latest && (!latest.end || today <= latest.end)) return latest
  const upcoming = list
    .filter(p => p.start && p.start > today)
    .sort((x, y) => x.start!.localeCompare(y.start!))[0]
  if (upcoming) return upcoming
  const undated = list.filter(p => p.start === null && p.end === null).at(-1)
  return undated ?? list[list.length - 1]
}
