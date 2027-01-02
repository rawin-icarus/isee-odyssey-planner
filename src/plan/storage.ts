import type { Period } from '../data/types'
import { readCones, type ConeMap } from './cones'
import { emptyPlan, normalizePlan, type Plan } from './plan'

/** Owned character id → Eidolon (null when unknown, e.g. ticked by hand). */
export type OwnedMap = Record<string, number | null>

const OWNED_KEY = 'iop.owned.v1'
const EIDOLON_MEMORY_KEY = 'iop.eidolons.v1'
const planKey = (periodId: string, custom = false) => `iop.plan.v1.${periodId}${custom ? '.custom' : ''}`

function read(key: string): unknown {
  try {
    const s = localStorage.getItem(key)
    return s === null ? undefined : JSON.parse(s)
  } catch {
    return undefined
  }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage full or blocked: keep working in memory */ }
}

const validE = (e: unknown): number | null => (typeof e === 'number' && Number.isInteger(e) && e >= 0 && e <= 6 ? e : null)

export function loadOwned(): OwnedMap | null {
  const v = read(OWNED_KEY)
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const out: OwnedMap = {}
  for (const [id, e] of Object.entries(v)) out[id] = validE(e)
  return out
}

/** Last known Eidolon of characters you unticked, so re-ticking brings it back. */
export function loadEidolonMemory(): Record<string, number> {
  const v = read(EIDOLON_MEMORY_KEY)
  const out: Record<string, number> = {}
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [id, e] of Object.entries(v)) { const n = validE(e); if (n !== null) out[id] = n }
  return out
}
export const saveEidolonMemory = (m: Record<string, number>) => write(EIDOLON_MEMORY_KEY, m)
/** Remembers an Eidolon, so ticking the character again brings it back (null = not known: keeps the last one). */
export const rememberEidolon = (id: string, e: number | null) => { if (e !== null) saveEidolonMemory({ ...loadEidolonMemory(), [id]: e }) }
/** Also remembers the Eidolon of every character this takes off the list, so it comes back when you tick them again. */
export const saveOwned = (o: OwnedMap) => {
  for (const [id, e] of Object.entries(loadOwned() ?? {})) if (!(id in o)) rememberEidolon(id, e)
  write(OWNED_KEY, o)
}

/** Your own light cones. Kept when a character is unticked, so ticking it again brings the light cone back. */
const CONES_KEY = 'iop.cones.v1'
export const loadCones = (): ConeMap => readCones(read(CONES_KEY))
export const saveCones = (c: ConeMap) => write(CONES_KEY, c)
export const ownedSet = (o: OwnedMap | null) => new Set(Object.keys(o ?? {}))

export function loadPlan(period: Period): Plan {
  const { bans: _bans, enemies: _enemies, specials: _specials, ...plan } = normalizePlan(read(planKey(period.id)), period) ?? emptyPlan(period)
  return plan
}
/** The saved Custom plan for this period, or null when there is none yet. */
export function loadCustomPlan(period: Period): Plan | null {
  const plan = normalizePlan(read(planKey(period.id, true)), period)
  return plan?.bans ? plan : null
}
/** Custom plans have their own slot, so they can never overwrite the real plan. */
export const savePlan = (plan: Plan) => write(planKey(plan.periodId, !!plan.bans), plan)

/** How the Roster page is laid out on wide screens: teams on top (stack) or characters and teams side by side. */
export type RosterView = 'stack' | 'side'
const ROSTER_VIEW_KEY = 'iop.rosterView.v1'
export function loadRosterView(): RosterView {
  return read(ROSTER_VIEW_KEY) === 'side' ? 'side' : 'stack'
}
export function saveRosterView(view: RosterView) {
  write(ROSTER_VIEW_KEY, view)
}

/** "Show bench" switch on the Overview (off unless turned on). */
const SHOW_BENCH_KEY = 'iop.showBench.v1'
export const loadShowBench = () => read(SHOW_BENCH_KEY) === true
export const saveShowBench = (on: boolean) => write(SHOW_BENCH_KEY, on)

/** Overview layout on wide screens. Null until the player picks one: then the new one shows, marked NEW. */
export type OverviewLayout = 'wide' | 'list'
const OVERVIEW_LAYOUT_KEY = 'iop.overviewLayout.v1'
export function loadOverviewLayout(): OverviewLayout | null {
  const v = read(OVERVIEW_LAYOUT_KEY)
  return v === 'wide' || v === 'list' ? v : null
}
export const saveOverviewLayout = (layout: OverviewLayout) => write(OVERVIEW_LAYOUT_KEY, layout)

/** The player removed the extras row. Until then it shows on every plan of their own. */
const EXTRAS_OFF_KEY = 'iop.extrasOff.v1'
export const loadExtrasOff = () => read(EXTRAS_OFF_KEY) === true
export const saveExtrasOff = (off: boolean) => write(EXTRAS_OFF_KEY, off)

/** "Hide banned" chip on the roster: one setting for Your characters, one for the friend picker. */
export type HideBannedList = 'mine' | 'friend'
const HIDE_BANNED_KEY: Record<HideBannedList, string> = { mine: 'iop.hideBanned.v1', friend: 'iop.hideBannedFriend.v1' }
export function loadHideBanned(list: HideBannedList): boolean {
  return read(HIDE_BANNED_KEY[list]) === true
}
export function saveHideBanned(list: HideBannedList, on: boolean) {
  write(HIDE_BANNED_KEY[list], on)
}

/** "Hide assigned" chip on the roster's Your characters. */
const HIDE_ASSIGNED_KEY = 'iop.hideAssigned.v1'
export function loadHideAssigned(): boolean {
  return read(HIDE_ASSIGNED_KEY) === true
}
export function saveHideAssigned(on: boolean) {
  write(HIDE_ASSIGNED_KEY, on)
}

/** Id of the last "What's new" card this player closed (or that was out before their first visit). */
const NEWS_KEY = 'iop.newsSeen.v1'
export const loadNewsSeen = (id: string) => read(NEWS_KEY) === id
export const saveNewsSeen = (id: string) => write(NEWS_KEY, id)

/** The NEW badge next to the period dropdown, until it has been opened once. Raise the number to show it to everyone again (v2: Custom got enemies). */
const PERIOD_MENU_KEY = 'iop.periodMenuSeen.v2'
export const loadPeriodMenuSeen = () => read(PERIOD_MENU_KEY) === true
export const savePeriodMenuSeen = () => write(PERIOD_MENU_KEY, true)
