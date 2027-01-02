import LZString from 'lz-string'
import type { Period } from '../data/types'
import { packCones, pickCones, unpackCones, type ConeMap } from './cones'
import type { CustomEnemies } from './enemies'
import { normalizePlan, type Plan } from './plan'
import type { Specials } from './specials'
import type { OwnedMap } from './storage'

/**
 * v2 adds o: the sharer's box, ids joined with '.' grouped by Eidolon ('0'..'6', 'u' = unknown).
 * b: custom bans (only on custom plans). en: their custom enemies, sp: their Trial, Fortune and Fairwind lists, only when there are any.
 * v3 replaces s (each stage's characters) with st (stage → team index, -1 = none) and adds tn (team names, only when set).
 * lc: the sharer's light cones for characters in teams; pc: the plan's own (friend and trials). Both only when there are any.
 * sw: characters traded on single stages, as [out, in, spot] ('' = nobody), only when there are any.
 */
export interface Compact {
  v: 1 | 2 | 3; p: string; o?: Record<string, string>; d: string; r: string[]; f: string | null; fe?: number
  s?: Record<string, string[]>; st?: Record<string, number>; sw?: Record<string, [string, string, number?][]>; tn?: string[]; tno?: string[]; lc?: Record<string, string>; pc?: Record<string, string>; ot?: string[]; b?: { e: string[]; p: string[] }; en?: CustomEnemies; sp?: Specials; rt: Record<string, string>; n: Record<string, string>
}

export function packBox(owned: OwnedMap): Record<string, string> {
  const groups: Record<string, string[]> = {}
  for (const [id, e] of Object.entries(owned)) (groups[e ?? 'u'] ??= []).push(id)
  return Object.fromEntries(Object.entries(groups).map(([k, ids]) => [k, ids.join('.')]))
}

export function unpackBox(o: unknown): OwnedMap | null {
  if (o === undefined) return null
  const out: OwnedMap = {}
  if (!o || typeof o !== 'object' || Array.isArray(o)) return out
  for (const [k, ids] of Object.entries(o)) {
    const e = k === 'u' ? null : /^[0-6]$/.test(k) ? Number(k) : undefined
    if (e === undefined || typeof ids !== 'string') continue
    for (const id of ids.split('.')) if (id) out[id] = e
  }
  return out
}

/** The part after `#plan=`: the plan plus the sharer's box, and their light cones, so helpers see what they own. */
export function encodePlan(plan: Plan, owned: OwnedMap | null, cones: ConeMap = {}): string {
  const lc = pickCones(cones, id => plan.roster.includes(id))
  const compact: Compact = {
    // r is written in team order ('' = empty spot, friend at its spot) so teams rebuild on open.
    v: 3, p: plan.periodId, d: plan.difficulty, r: plan.teams.flat().map(id => id ?? ''), f: plan.friend,
    st: Object.fromEntries(Object.entries(plan.stageTeams).map(([k, t]) => [k, t ?? -1])),
    ...(plan.stageSwaps ? { sw: Object.fromEntries(Object.entries(plan.stageSwaps).map(([k, list]) =>
      [k, list.map((s): [string, string, number?] => (s.out === null ? ['', s.in ?? '', s.spot] : [s.out, s.in ?? '']))])) } : {}),
    ...(plan.teamNames ? { tn: plan.teamNames } : {}),
    ...(plan.teamNotes ? { tno: plan.teamNotes } : {}),
    ...(plan.ownTrials ? { ot: plan.ownTrials } : {}),
    ...(Object.keys(lc).length ? { lc: packCones(lc) } : {}),
    ...(plan.cones ? { pc: packCones(plan.cones) } : {}),
    ...(plan.bans ? { b: { e: plan.bans.elements, p: plan.bans.paths } } : {}),
    ...(plan.enemies ? { en: plan.enemies } : {}),
    ...(plan.specials ? { sp: plan.specials } : {}),
    rt: plan.route,
    ...(plan.friend && plan.friendE != null ? { fe: plan.friendE } : {}),
    n: Object.fromEntries(Object.entries(plan.notes).filter(([, t]) => t).map(([k, t]) => [k, t])),
    ...(owned ? { o: packBox(owned) } : {}),
  }
  return LZString.compressToEncodedURIComponent(JSON.stringify(compact))
}

export function unpack(encoded: string): Compact | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded)
    if (!json) return null
    const c = JSON.parse(json)
    return c && typeof c === 'object' && (c.v === 1 || c.v === 2 || c.v === 3) && typeof c.p === 'string' ? c : null
  } catch {
    return null
  }
}

const toRaw = (c: Compact) => ({
  v: 1, periodId: c.p, difficulty: c.d, friend: c.f ?? null, friendE: c.fe ?? null,
  roster: Array.isArray(c.r) ? c.r.filter(Boolean) : c.r,
  teams: Array.isArray(c.r) ? Array.from({ length: Math.ceil(c.r.length / 4) }, (_, i) => c.r.slice(i * 4, i * 4 + 4).map(id => id || null)) : undefined,
  slots: c.s === undefined ? {} : c.s && typeof c.s === 'object'
    ? Object.fromEntries(Object.entries(c.s).map(([k, arr]) => [k, Array.isArray(arr) ? arr.map(id => id || null) : arr]))
    : c.s,
  ...(c.st && typeof c.st === 'object' ? { stageTeams: Object.fromEntries(Object.entries(c.st).map(([k, t]) => [k, t === -1 ? null : t])) } : {}),
  ...(c.sw && typeof c.sw === 'object' ? { stageSwaps: Object.fromEntries(Object.entries(c.sw).map(([k, list]) =>
    [k, Array.isArray(list) ? list.filter(Array.isArray).map(([o, i, spot]) => ({ out: o === '' ? null : o, in: i === '' ? null : i, spot })) : []])) } : {}),
  ...(Array.isArray(c.tn) ? { teamNames: c.tn } : {}),
  ...(Array.isArray(c.tno) ? { teamNotes: c.tno } : {}),
  ...(Array.isArray(c.ot) ? { ownTrials: c.ot } : {}),
  ...(c.pc ? { cones: unpackCones(c.pc) } : {}),
  ...(c.b && typeof c.b === 'object' ? { bans: { elements: c.b.e, paths: c.b.p } } : {}),
  ...(c.en ? { enemies: c.en } : {}),
  ...(c.sp ? { specials: c.sp } : {}),
  route: c.rt, notes: c.n,
})

export function decodeShare(encoded: string, periods: Period[]): { plan: Plan; owned: OwnedMap | null; cones: ConeMap } | null {
  const c = unpack(encoded)
  const period = c && periods.find(p => p.id === c.p)
  const plan = period ? normalizePlan(toRaw(c), period) : null
  return plan ? { plan, owned: unpackBox(c!.o), cones: unpackCones(c!.lc) } : null
}

export const decodePlan = (encoded: string, periods: Period[]) => decodeShare(encoded, periods)?.plan ?? null

export const shareUrl = (plan: Plan, owned: OwnedMap | null, base: string, cones?: ConeMap) => `${base}#plan=${encodePlan(plan, owned, cones)}`

/** Share link for the plan, always at the site root (the app has no other pages). */
export const currentPlanLink = (plan: Plan, owned: OwnedMap | null, cones?: ConeMap) => shareUrl(plan, owned, `${location.origin}/`, cones)

/** The Worker sends expired or unknown short links here. */
export const MISSING_HASH = '#plan-missing'

export type ShareRead =
  | { status: 'none' } | { status: 'broken' } | { status: 'unknownPeriod' } | { status: 'missing' }
  | { status: 'ok'; plan: Plan; owned: OwnedMap | null; cones: ConeMap }

export function readShareHash(hash: string, periods: Period[]): ShareRead {
  if (hash === MISSING_HASH) return { status: 'missing' }
  const m = /^#plan=(.*)$/.exec(hash)
  if (!m) return { status: 'none' }
  const c = unpack(m[1])
  if (!c) return { status: 'broken' }
  if (!periods.some(p => p.id === c.p)) return { status: 'unknownPeriod' }
  // Anyone can write a link: one the reader trips over must not take the page down.
  try {
    const d = decodeShare(m[1], periods)
    return d ? { status: 'ok', ...d } : { status: 'broken' }
  } catch {
    return { status: 'broken' }
  }
}
