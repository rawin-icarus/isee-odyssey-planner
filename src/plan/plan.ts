import type { Catalog, Period } from '../data/types'
import { canAddToRoster, canSetFriend, layoutOf, rosterMembers } from '../rules/roster'
import { canPlace, copyTeam, moveTeam, placeTeamPartial, swapTeams, type SlotRef } from '../rules/stages'
import { emptyTeams, firstEmpty, packTeams, rosterFromTeams, teamOf, teamShape, type SpotRef, type Teams } from '../rules/teams'
import { OK, fail, type Result } from '../rules/result'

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
  /** Team boxes (6 × 4 for D4). The source of truth for the roster: `roster` is always derived from it. */
  teams: Teams
  /**
   * Stage places left open when someone left a team spot, keyed `team:spot`. Whoever fills that spot next
   * takes them over, so a team keeps its stages when a member is replaced. Optional (older plans have none).
   */
  gaps?: Record<string, SlotRef[]>
}

export const NOTE_MAX = 60

export function emptyPlan(period: Period, difficulty = '4'): Plan {
  const stages = period.difficulties[difficulty].stages
  const slots = Object.fromEntries(stages.map(s => [s.id, Array<string | null>(s.slots).fill(null)]))
  const route: Record<string, string> = {}
  for (const s of stages) if (s.routeGroup && !route[s.routeGroup]) route[s.routeGroup] = s.id
  const teams = emptyTeams(teamShape(period.difficulties[difficulty]))
  return { v: 1, periodId: period.id, difficulty, roster: [], friend: null, slots, route, notes: {}, teams }
}

const isStrArr = (x: unknown): x is string[] => Array.isArray(x) && x.every(i => typeof i === 'string')
const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/** Reads saved team boxes ('' or anything not a string = empty), sized to `size`, each id kept once. */
function readTeams(raw: unknown, size: number): Teams {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw.filter(Array.isArray).map(box => Array.from({ length: size }, (_, i) => {
    const id = box[i]
    if (typeof id !== 'string' || !id || seen.has(id)) return null
    seen.add(id)
    return id
  }))
}

/** Reads saved open stage places, keeping only refs to slots that exist. */
function readGaps(raw: unknown, slots: Plan['slots']): Plan['gaps'] | undefined {
  if (!isRecord(raw)) return undefined
  const out: Record<string, SlotRef[]> = {}
  for (const [k, refs] of Object.entries(raw)) {
    if (!/^\d+:\d+$/.test(k) || !Array.isArray(refs)) continue
    const ok = refs.filter((r): r is SlotRef => isRecord(r) && typeof r.stageId === 'string' && Number.isInteger(r.slot)
      && (r.slot as number) >= 0 && (r.slot as number) < (slots[r.stageId as string]?.length ?? 0))
    if (ok.length) out[k] = ok.map(r => ({ stageId: r.stageId, slot: r.slot }))
  }
  return Object.keys(out).length ? out : undefined
}

/** For each filled stage, the team that shares the most characters with it; null if no overlap or a tie. */
export function matchStageTeams(slots: Plan['slots'], teams: Teams): Record<string, number | null> {
  return Object.fromEntries(Object.entries(slots).flatMap(([stageId, arr]) => {
    const inStage = new Set(arr.filter((id): id is string => !!id))
    if (!inStage.size) return []
    const counts = teams.map(box => box.filter(id => id && inStage.has(id)).length)
    const best = Math.max(0, ...counts)
    const winners = counts.flatMap((n, t) => (n === best ? [t] : []))
    return [[stageId, best > 0 && winners.length === 1 ? winners[0] : null]]
  }))
}

/**
 * Older plans keep a copy of each stage's characters, which roster edits could leave stale.
 * Each stage is rebuilt from its best-matching team, placed the way dropping that team places it.
 */
function repairStages(slots: Plan['slots'], teams: Teams): Plan['slots'] {
  const out = { ...slots }
  for (const [stageId, t] of Object.entries(matchStageTeams(slots, teams))) {
    if (t === null) continue
    const team = teams[t].filter(Boolean), now = slots[stageId].filter(Boolean)
    if (team.length === now.length && team.every(id => now.includes(id))) continue
    out[stageId] = slots[stageId].map((_, i) => teams[t][i] ?? null)
  }
  return out
}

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
  // Old plans have no teams: their roster (then the friend) is packed into the boxes in order. Nobody is dropped.
  const shape = teamShape(period.difficulties[difficulty])
  const saved = readTeams(raw.teams, shape.size)
  const start = [...saved, ...emptyTeams(shape).slice(saved.length)]
  const teams = packTeams([...raw.roster, ...(raw.friend ? [raw.friend] : [])], shape, start)
  const friend = raw.friend
  const gaps = readGaps(raw.gaps, base.slots)
  return { ...base, slots: repairStages(base.slots, teams), roster: rosterFromTeams(teams, friend), friend, teams, ...(friendE !== null ? { friendE } : {}), ...(gaps ? { gaps } : {}) }
}

export type PlanAction =
  | { type: 'toggleRoster'; charId: string }
  | { type: 'addToTeam'; charId: string; team?: number; spot?: number }
  | { type: 'swapIntoTeam'; charId: string; team: number; spot: number }
  | { type: 'moveTeamSpot'; from: SpotRef; to: SpotRef }
  | { type: 'clearRoster' }
  | { type: 'placeTeam'; team: number; stageId: string }
  | { type: 'setFriend'; charId: string | null; team?: number }
  | { type: 'setFriendEidolon'; eidolon: number | null }
  | { type: 'place'; stageId: string; slot: number; charId: string; from?: SlotRef }
  | { type: 'clear'; stageId: string; slot: number }
  | { type: 'setRoute'; group: string; stageId: string }
  | { type: 'setNote'; stageId: string; text: string }
  | { type: 'clearStages' }
  | { type: 'copyTeam'; from: string; to: string }
  | { type: 'moveTeam'; from: string; to: string }
  | { type: 'swapTeams'; from: string; to: string }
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

/** New teams, with the roster re-derived from them. */
const withTeams = (plan: Plan, teams: Teams): Plan => ({ ...plan, teams, roster: rosterFromTeams(teams, plan.friend) })

const gapKey = (at: SpotRef) => `${at.team}:${at.spot}`

const withGaps = (plan: Plan, gaps: Record<string, SlotRef[]>): Plan => {
  const { gaps: _old, ...rest } = plan // eslint-disable-line @typescript-eslint/no-unused-vars
  return Object.keys(gaps).length ? { ...rest, gaps } : rest
}

/** Remembers the stage places `id` holds as open places of spot `at` (call before they are cleared). */
function vacate(plan: Plan, at: SpotRef, id: string): Plan {
  const refs = Object.entries(plan.slots).flatMap(([stageId, arr]) => arr.flatMap((x, slot) => (x === id ? [{ stageId, slot }] : [])))
  const gaps = { ...plan.gaps }
  if (refs.length) gaps[gapKey(at)] = refs
  else delete gaps[gapKey(at)]
  return withGaps(plan, gaps)
}

/** `id` has just filled spot `at`: it takes that spot's open stage places that are still empty and allowed. */
function fillGap(plan: Plan, at: SpotRef, id: string, ctx: PlanCtx): Plan {
  const refs = plan.gaps?.[gapKey(at)]
  if (!refs) return plan
  const gaps = { ...plan.gaps }
  delete gaps[gapKey(at)]
  let next = withGaps(plan, gaps)
  for (const ref of refs) {
    if (next.slots[ref.stageId]?.[ref.slot] !== null) continue
    if (canPlace(next, ctx.period, ctx.catalog, ref, id).ok) next = { ...next, slots: setSlot(next.slots, ref, id) }
  }
  return next
}

const setSpot = (teams: Teams, at: SpotRef, id: string | null): Teams =>
  teams.map((box, t) => (t === at.team ? box.map((x, i) => (i === at.spot ? id : x)) : box))

/** Where a character would go: the given spot if empty, else the first empty spot of `team`, else of any team. */
function spotFor(teams: Teams, team?: number, spot?: number): SpotRef | null {
  if (team !== undefined) {
    if (spot !== undefined && teams[team]?.[spot] === null) return { team, spot }
    return firstEmpty(teams, team)
  }
  return firstEmpty(teams)
}

/** Can `charId` join a team (in `team` if given)? Gives the reason shown to the player when not. */
export function canAddToTeam(plan: Plan, period: Period, catalog: Catalog, owned: Set<string>, charId: string, team?: number): Result {
  if (teamOf(plan.teams, charId)) return fail('Already in a team')
  const r = canAddToRoster(plan, period, charId, owned, catalog)
  if (!r.ok) return r
  if (!spotFor(plan.teams, team)) return fail(team !== undefined ? `Team ${team + 1} is full` : 'Every team is full')
  return OK
}

/** The plan with whoever sits in `at` taken out (roster or friend, and every stage). */
function withoutOccupant(plan: Plan, at: SpotRef, ctx: PlanCtx): Plan {
  const occupant = plan.teams[at.team]?.[at.spot]
  if (!occupant) return plan
  return planReducer(ctx)(plan, occupant === plan.friend ? { type: 'setFriend', charId: null } : { type: 'toggleRoster', charId: occupant })
}

/** Can `charId` take spot `at`, sending its occupant (if any) back out of the roster? */
export function canSwapIntoTeam(plan: Plan, period: Period, catalog: Catalog, owned: Set<string>, charId: string, at: SpotRef): Result {
  if (teamOf(plan.teams, charId)) return fail('Already in a team')
  return canAddToTeam(withoutOccupant(plan, at, { period, catalog, owned }), period, catalog, owned, charId, at.team)
}

/** Enforces the rules: an action that breaks them returns the same plan object. */
export function planReducer(ctx: PlanCtx) {
  return (plan: Plan, action: PlanAction): Plan => {
    const { period, catalog, owned } = ctx
    switch (action.type) {
      case 'toggleRoster': {
        if (plan.roster.includes(action.charId)) {
          const at = teamOf(plan.teams, action.charId)
          const teams = at ? setSpot(plan.teams, at, null) : plan.teams
          const kept = at ? vacate(plan, at, action.charId) : plan
          return { ...withTeams(kept, teams), slots: dropEverywhere(plan.slots, action.charId) }
        }
        return planReducer(ctx)(plan, { type: 'addToTeam', charId: action.charId })
      }
      case 'addToTeam': {
        if (!canAddToTeam(plan, period, catalog, owned, action.charId, action.team).ok) return plan
        const at = spotFor(plan.teams, action.team, action.spot)!
        return fillGap(withTeams(plan, setSpot(plan.teams, at, action.charId)), at, action.charId, ctx)
      }
      case 'swapIntoTeam': {
        const at = { team: action.team, spot: action.spot }
        if (plan.teams[at.team]?.[at.spot] === undefined) return plan
        if (!canSwapIntoTeam(plan, period, catalog, owned, action.charId, at).ok) return plan
        return planReducer(ctx)(withoutOccupant(plan, at, ctx), { type: 'addToTeam', charId: action.charId, team: at.team, spot: at.spot })
      }
      case 'moveTeamSpot': {
        const { from, to } = action
        const moving = plan.teams[from.team]?.[from.spot]
        if (!moving || plan.teams[to.team]?.[to.spot] === undefined || (from.team === to.team && from.spot === to.spot)) return plan
        const occupant = plan.teams[to.team][to.spot]
        // Open stage places belong to the empty spot, so they move with it.
        const gaps = { ...plan.gaps }
        const [gf, gt] = [gaps[gapKey(from)], gaps[gapKey(to)]]
        delete gaps[gapKey(from)]; delete gaps[gapKey(to)]
        if (gt) gaps[gapKey(from)] = gt
        if (gf) gaps[gapKey(to)] = gf
        return withTeams(withGaps(plan, gaps), setSpot(setSpot(plan.teams, to, moving), from, occupant))
      }
      case 'clearRoster': {
        const slots = rosterMembers(plan).reduce(dropEverywhere, plan.slots)
        const teams = plan.teams.map(box => box.map(() => null))
        return withGaps({ ...plan, roster: [], friend: null, friendE: null, teams, slots }, {})
      }
      case 'placeTeam': {
        const team = plan.teams[action.team]
        const r = team ? placeTeamPartial(plan, period, catalog, team, action.stageId) : null
        return r?.ok ? r.plan : plan
      }
      case 'setFriend': {
        const old = plan.friend
        const freed = (slots: Plan['slots']) => (old && old !== action.charId && !plan.roster.includes(old) ? dropEverywhere(slots, old) : slots)
        const oldSpot = old ? teamOf(plan.teams, old) : null
        if (action.charId === null) {
          const teams = oldSpot ? setSpot(plan.teams, oldSpot, null) : plan.teams
          const kept = oldSpot && old ? vacate(plan, oldSpot, old) : plan
          return { ...kept, friend: null, friendE: null, teams, slots: freed(plan.slots) }
        }
        if (!canSetFriend(plan, period, action.charId, catalog).ok) return plan
        if (action.charId === plan.friend) return plan
        const id = action.charId
        const at = oldSpot ?? spotFor(plan.teams, action.team) ?? firstEmpty(plan.teams)
        const teams = at ? setSpot(plan.teams, at, id) : packTeams([id], teamShape(layoutOf(plan, period)), plan.teams)
        const kept = oldSpot && old ? vacate(plan, oldSpot, old) : plan
        const next = { ...kept, friend: id, friendE: null, teams, slots: freed(plan.slots) }
        return at ? fillGap(next, at, id, ctx) : next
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
      case 'swapTeams': {
        const r = swapTeams(plan, period, catalog, action.from, action.to)
        return r.ok ? r.plan : plan
      }
      case 'clearStages':
        return { ...withGaps(plan, {}), slots: Object.fromEntries(Object.entries(plan.slots).map(([k, arr]) => [k, arr.map(() => null)])) }
      case 'replace':
        return action.plan
    }
  }
}
