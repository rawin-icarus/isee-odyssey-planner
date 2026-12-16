import type { Catalog, Period } from '../data/types'
import { canAddToRoster, canSetFriend, layoutOf } from '../rules/roster'
import { canPlace, copyTeam, moveTeam, type SlotRef } from '../rules/stages'

export interface Plan {
  v: 1
  periodId: string
  difficulty: string
  roster: string[]
  friend: string | null
  /** Friend pick's Eidolon (0–6), if set. Optional so older saved plans still load. */
  friendE?: number | null
  slots: Record<string, (string | null)[]>
  route: Record<string, string>
  notes: Record<string, string>
}

export const NOTE_MAX = 60

export function emptyPlan(period: Period, difficulty = '4'): Plan {
  const stages = period.difficulties[difficulty].stages
  const slots = Object.fromEntries(stages.map(s => [s.id, Array<string | null>(s.slots).fill(null)]))
  const route: Record<string, string> = {}
  for (const s of stages) if (s.routeGroup && !route[s.routeGroup]) route[s.routeGroup] = s.id
  return { v: 1, periodId: period.id, difficulty, roster: [], friend: null, slots, route, notes: {} }
}

const isStrArr = (x: unknown): x is string[] => Array.isArray(x) && x.every(i => typeof i === 'string')
const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/**
 * Checks the shape of a stored or shared plan and fits it to the period's current layout:
 * unknown stage ids are dropped, missing stages get empty slots. Character ids are kept as-is
 * (problems are flagged, never deleted). Returns null when the shape is wrong.
 */
export function normalizePlan(raw: unknown, period: Period): Plan | null {
  if (!isRecord(raw) || raw.v !== 1 || raw.periodId !== period.id) return null
  const difficulty = typeof raw.difficulty === 'string' ? raw.difficulty : '4'
  if (!period.difficulties[difficulty]) return null
  if (!isStrArr(raw.roster) || !(raw.friend === null || typeof raw.friend === 'string')) return null
  if (!isRecord(raw.slots) || !isRecord(raw.route) || !isRecord(raw.notes)) return null
  const base = emptyPlan(period, difficulty)
  for (const s of period.difficulties[difficulty].stages) {
    const arr = raw.slots[s.id]
    if (Array.isArray(arr)) base.slots[s.id] = base.slots[s.id].map((_, i) => (typeof arr[i] === 'string' && arr[i] ? arr[i] : null))
    const r = s.routeGroup && raw.route[s.routeGroup]
    if (r === s.id) base.route[s.routeGroup!] = s.id
    const n = raw.notes[s.id]
    if (typeof n === 'string' && n) base.notes[s.id] = n.slice(0, NOTE_MAX)
  }
  const fe = raw.friendE
  const friendE = raw.friend && Number.isInteger(fe) && (fe as number) >= 0 && (fe as number) <= 6 ? (fe as number) : null
  return { ...base, roster: [...new Set(raw.roster)], friend: raw.friend, ...(friendE !== null ? { friendE } : {}) }
}

export type PlanAction =
  | { type: 'toggleRoster'; charId: string }
  | { type: 'setFriend'; charId: string | null }
  | { type: 'setFriendEidolon'; eidolon: number | null }
  | { type: 'place'; stageId: string; slot: number; charId: string; from?: SlotRef }
  | { type: 'clear'; stageId: string; slot: number }
  | { type: 'setRoute'; group: string; stageId: string }
  | { type: 'setNote'; stageId: string; text: string }
  | { type: 'clearStages' }
  | { type: 'copyTeam'; from: string; to: string }
  | { type: 'moveTeam'; from: string; to: string }
  | { type: 'replace'; plan: Plan }

export interface PlanCtx { period: Period; catalog: Catalog; owned: Set<string> }

const setSlot = (slots: Plan['slots'], ref: SlotRef, id: string | null): Plan['slots'] => {
  const arr = [...(slots[ref.stageId] ?? [])]
  arr[ref.slot] = id
  return { ...slots, [ref.stageId]: arr }
}

/** Takes a character out of every stage slot (used when it leaves the roster or stops being the friend). */
const dropEverywhere = (slots: Plan['slots'], id: string): Plan['slots'] =>
  Object.fromEntries(Object.entries(slots).map(([k, arr]) => [k, arr.map(x => (x === id ? null : x))]))

/** Enforces the rules: an action that breaks them returns the same plan object. */
export function planReducer(ctx: PlanCtx) {
  return (plan: Plan, action: PlanAction): Plan => {
    const { period, catalog, owned } = ctx
    switch (action.type) {
      case 'toggleRoster': {
        if (plan.roster.includes(action.charId)) {
          const slots = plan.friend === action.charId ? plan.slots : dropEverywhere(plan.slots, action.charId)
          return { ...plan, roster: plan.roster.filter(id => id !== action.charId), slots }
        }
        if (!canAddToRoster(plan, period, action.charId, owned, catalog).ok) return plan
        return { ...plan, roster: [...plan.roster, action.charId] }
      }
      case 'setFriend': {
        const old = plan.friend
        const freed = (slots: Plan['slots']) => (old && old !== action.charId && !plan.roster.includes(old) ? dropEverywhere(slots, old) : slots)
        if (action.charId === null) return { ...plan, friend: null, friendE: null, slots: freed(plan.slots) }
        if (!canSetFriend(plan, period, action.charId, catalog).ok) return plan
        if (action.charId === plan.friend) return plan
        return { ...plan, friend: action.charId, friendE: null, slots: freed(plan.slots) }
      }
      case 'setFriendEidolon': {
        const e = action.eidolon
        if (!plan.friend || (e !== null && !(Number.isInteger(e) && e >= 0 && e <= 6))) return plan
        return { ...plan, friendE: e }
      }
      case 'place': {
        const target = { stageId: action.stageId, slot: action.slot }
        if (!canPlace(plan, period, catalog, target, action.charId, action.from).ok) return plan
        const occupant = plan.slots[action.stageId]?.[action.slot] ?? null
        let slots = setSlot(plan.slots, target, action.charId)
        if (action.from) {
          const swapBack = occupant && occupant !== action.charId ? occupant : null
          if (swapBack) {
            const after = { ...plan, slots: setSlot(slots, action.from, null) }
            if (!canPlace(after, period, catalog, action.from, swapBack).ok) return plan
          }
          slots = setSlot(slots, action.from, swapBack)
        }
        return { ...plan, slots }
      }
      case 'clear':
        return { ...plan, slots: setSlot(plan.slots, action, null) }
      case 'setRoute': {
        const ok = layoutOf(plan, period).stages.some(s => s.id === action.stageId && s.routeGroup === action.group)
        return ok ? { ...plan, route: { ...plan.route, [action.group]: action.stageId } } : plan
      }
      case 'setNote':
        return { ...plan, notes: { ...plan.notes, [action.stageId]: action.text.slice(0, NOTE_MAX) } }
      case 'copyTeam': {
        const r = copyTeam(plan, period, catalog, action.from, action.to)
        return r.ok ? r.plan : plan
      }
      case 'moveTeam': {
        const r = moveTeam(plan, period, catalog, action.from, action.to)
        return r.ok ? r.plan : plan
      }
      case 'clearStages':
        return { ...plan, slots: Object.fromEntries(Object.entries(plan.slots).map(([k, arr]) => [k, arr.map(() => null)])) }
      case 'replace':
        return action.plan
    }
  }
}
