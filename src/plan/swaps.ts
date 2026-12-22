import type { Teams } from '../rules/teams'

/**
 * One exception on one stage: `in` plays there instead of the team's `out`. `out: null` fills an empty
 * team spot (`spot` says which); `in: null` leaves the place empty because `out` plays elsewhere.
 * Keyed by the replaced character, not the place, so reordering a team can't swap the wrong person.
 */
export interface StageSwap { out: string | null; in: string | null; spot?: number }
export type StageSwaps = Record<string, StageSwap[]>
type Lineup = (string | null)[]

/** Where a swap lands in the team's box, or -1 when it no longer fits the team. */
const placeOf = (box: Lineup, s: StageSwap): number =>
  s.out !== null ? box.indexOf(s.out) : s.spot !== undefined && box[s.spot] === null ? s.spot : -1

/** The team's lineup with a stage's swaps on top. */
export function applySwaps(box: Lineup, swaps: StageSwap[] = []): Lineup {
  const out = [...box]
  for (const s of swaps) {
    const i = placeOf(box, s)
    if (i !== -1) out[i] = s.in
  }
  return out
}

/** The stage's swaps after putting `id` at place `i`. Putting the team's own character back removes the swap. */
export function setPlace(box: Lineup, swaps: StageSwap[] = [], i: number, id: string | null): StageSwap[] {
  const rest = swaps.filter(s => placeOf(box, s) !== i)
  if (id === box[i]) return rest
  return [...rest, box[i] === null ? { out: null, in: id, spot: i } : { out: box[i], in: id }]
}

/** Reads saved or shared swaps, dropping anything with the wrong shape. `cleanSwaps` then checks them against the plan. */
export function readSwaps(raw: unknown): StageSwaps | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const isId = (x: unknown): x is string | null => x === null || (typeof x === 'string' && x !== '')
  return Object.fromEntries(Object.entries(raw).map(([stageId, list]) => [stageId, (Array.isArray(list) ? list : []).flatMap((s): StageSwap[] => {
    if (!s || typeof s !== 'object' || !isId(s.out) || !isId(s.in)) return []
    if (s.out !== null) return [{ out: s.out, in: s.in }]
    return Number.isInteger(s.spot) ? [{ out: null, in: s.in, spot: s.spot }] : []
  })]))
}

/** Same swaps with one character's id changed (a new friend pick, another path of the character, a preview id). */
export function renameInSwaps(swaps: StageSwaps | undefined, rename: (id: string) => string): StageSwaps | undefined {
  const r = (id: string | null) => (id === null ? null : rename(id))
  return swaps && Object.fromEntries(Object.entries(swaps).map(([k, list]) => [k, list.map(s => ({ ...s, out: r(s.out), in: r(s.in) }))]))
}

/**
 * A team member who came back at a teammate's place takes their own place again, and whoever was standing in
 * for them covers the teammate instead. So a swap is always a visitor (or an empty place), never a teammate.
 */
function settleHome(box: Lineup, swaps: StageSwap[]): StageSwap[] {
  let list = swaps
  for (;;) {
    const back = list.find(s => s.in !== null && box.includes(s.in))
    if (!back) return list
    const standIn = list.find(s => s.out === back.in)
    const rest = list.filter(s => s !== back && s !== standIn)
    const id = standIn?.in ?? null
    list = id === back.out ? rest : [...rest, { ...back, in: id }]
  }
}

/**
 * Keeps only swaps that still make sense: the stage has a team, the replaced character is in it, the newcomer
 * is in some team, and nobody is on the stage twice. Undefined when none are left.
 */
export function cleanSwaps(swaps: StageSwaps | undefined, teams: Teams, stageTeams: Record<string, number | null>): StageSwaps | undefined {
  if (!swaps) return undefined
  const members = new Set(teams.flat())
  const out: StageSwaps = {}
  for (const [stageId, list] of Object.entries(swaps)) {
    const t = stageTeams[stageId]
    const box = t === null || t === undefined ? undefined : teams[t]
    if (!box) continue
    const taken = new Set<number>()
    let kept = list.filter(s => {
      const i = placeOf(box, s)
      if (i === -1 || taken.has(i) || s.in === s.out || (s.in !== null && !members.has(s.in))) return false
      taken.add(i)
      return true
    })
    // Dropping a swap brings its `out` back, which can clash with another swap: repeat until nobody is doubled.
    for (;;) {
      const lineup = applySwaps(box, kept)
      const clash = kept.find(s => s.in !== null && lineup.filter(id => id === s.in).length > 1)
      if (!clash) break
      kept = kept.filter(s => s !== clash)
    }
    kept = settleHome(box, kept)
    if (kept.length) out[stageId] = kept
  }
  return Object.keys(out).length ? out : undefined
}
