import LZString from 'lz-string'
import type { Period } from '../data/types'
import { NOTE_MAX, normalizePlan, type Plan } from './plan'

interface Compact {
  v: 1; p: string; d: string; r: string[]; f: string | null; fe?: number
  s: Record<string, string[]>; rt: Record<string, string>; n: Record<string, string>
}

/** The part after `#plan=`. The owned set is never included. */
export function encodePlan(plan: Plan): string {
  const compact: Compact = {
    v: 1, p: plan.periodId, d: plan.difficulty, r: plan.roster, f: plan.friend,
    s: Object.fromEntries(Object.entries(plan.slots).map(([k, arr]) => [k, arr.map(id => id ?? '')])),
    rt: plan.route,
    ...(plan.friend && plan.friendE != null ? { fe: plan.friendE } : {}),
    n: Object.fromEntries(Object.entries(plan.notes).filter(([, t]) => t).map(([k, t]) => [k, t.slice(0, NOTE_MAX)])),
  }
  return LZString.compressToEncodedURIComponent(JSON.stringify(compact))
}

function unpack(encoded: string): Compact | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded)
    if (!json) return null
    const c = JSON.parse(json)
    return c && typeof c === 'object' && c.v === 1 && typeof c.p === 'string' ? c : null
  } catch {
    return null
  }
}

const toRaw = (c: Compact) => ({
  v: c.v, periodId: c.p, difficulty: c.d, roster: c.r, friend: c.f ?? null, friendE: c.fe ?? null,
  slots: c.s && typeof c.s === 'object'
    ? Object.fromEntries(Object.entries(c.s).map(([k, arr]) => [k, Array.isArray(arr) ? arr.map(id => id || null) : arr]))
    : c.s,
  route: c.rt, notes: c.n,
})

export function decodePlan(encoded: string, periods: Period[]): Plan | null {
  const c = unpack(encoded)
  const period = c && periods.find(p => p.id === c.p)
  return period ? normalizePlan(toRaw(c), period) : null
}

export const shareUrl = (plan: Plan, base: string) => `${base}#plan=${encodePlan(plan)}`

/** Share link for the plan, always at the site root (the app has no other pages). */
export const currentPlanLink = (plan: Plan) => shareUrl(plan, `${location.origin}/`)

export type ShareRead =
  | { status: 'none' } | { status: 'broken' } | { status: 'unknownPeriod' } | { status: 'ok'; plan: Plan }

export function readShareHash(hash: string, periods: Period[]): ShareRead {
  const m = /^#plan=(.*)$/.exec(hash)
  if (!m) return { status: 'none' }
  const c = unpack(m[1])
  if (!c) return { status: 'broken' }
  if (!periods.some(p => p.id === c.p)) return { status: 'unknownPeriod' }
  const plan = decodePlan(m[1], periods)
  return plan ? { status: 'ok', plan } : { status: 'broken' }
}
