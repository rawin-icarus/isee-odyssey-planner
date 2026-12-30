import type { Period } from './types'

const modules = import.meta.glob<{ default: Period }>('./periods/*.json', { eager: true })
/** p10 after p9: plain sort() would put it right after p1. */
export const byNumber = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })
export const periods: Period[] = Object.keys(modules).sort(byNumber).map(k => modules[k].default)

/**
 * The game's day as YYYY-MM-DD: periods start at the 03:00 reset (Asia server, Thailand time), read on the player's own clock.
 * shortcut: other time zones can be a few hours off their server's reset, add a server choice if players notice.
 */
export const gameDay = (now: Date) => new Date(now.getTime() - 3 * 3_600_000).toLocaleDateString('sv-SE')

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
