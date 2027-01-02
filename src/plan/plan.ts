import type { Catalog, Period } from '../data/types'
import { canAddToRoster, canSetFriend, hasExtras, layoutOf, rosterCount, rosterMembers, teamsIn } from '../rules/roster'
import { EXTRA_BOXES, emptyTeams, firstEmpty, packTeams, rosterFromTeams, teamOf, teamShape, type SpotRef, type Teams } from '../rules/teams'
import { OK, fail, type Result } from '../rules/result'
import { canPlace } from '../rules/eligibility'
import { multiPathName, pathsOf } from '../data/multiPath'
import { readBans, type Bans } from './bans'
import { readEnemies, type CustomEnemies, type CustomEnemy } from './enemies'
import { readSpecials, type SpecialKind, type Specials } from './specials'
import { pickCones, readCones, withCone, type Cone, type ConeMap } from './cones'
import { applySwaps, cleanSwaps, readSwaps, renameInSwaps, setPlace, type StageSwap, type StageSwaps } from './swaps'
import type { SlotRef } from '../rules/stages'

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
  /** Team boxes (6 × 4 for D4), then the extras' boxes when they are on. The source of truth for the roster: `roster` is always derived from it. */
  teams: Teams
  /** Which team each stage uses (index into `teams`), or null. The source of truth for stages. */
  stageTeams: Record<string, number | null>
  /** Characters traded on single stages, on top of the stage's team. Only present when there are any. */
  stageSwaps?: StageSwaps
  /** Custom team names; '' or missing = the default "Team N". Only present when one is set. */
  teamNames?: string[]
  /** Team notes by team box ('' = none), up to TEAM_NOTE_MAX each. Only present when one is set. */
  teamNotes?: string[]
  /** Trial characters in the roster that are your own copy (shown with your Eidolon). Others are the trial version. */
  ownTrials?: string[]
  /** Light cones of the friend and the trial characters (an import can't know them). Yours are saved apart. */
  cones?: ConeMap
  /** Custom bans. Present = this is the custom plan, saved apart from the real one. */
  bans?: Bans
  /** The player's own enemies on single stages. Only on the custom plan, and only when there are any. */
  enemies?: CustomEnemies
  /** The player's own Trial, Fortune and Fairwind lists. Only on the custom plan, and only the ones they changed. */
  specials?: Specials
}

export const NOTE_MAX = 60
/** Team notes get more room than stage notes (a team's plan often needs a sentence). */
export const TEAM_NOTE_MAX = 200
export const TEAM_NAME_MAX = 20

export const teamName = (plan: Plan, team: number): string => plan.teamNames?.[team] || `Team ${team + 1}`
/** The team's name, or 'Extras' for the boxes after the teams. */
export const boxName = (plan: Plan, period: Period, team: number): string => (team < teamsIn(plan, period) ? teamName(plan, team) : 'Extras')
/** The plan's Trial characters. Also right when `period` is the real one, or was made before the plan's lists changed. */
export const trialsOf = (plan: Plan, period: Period): string[] => plan.specials?.trials ?? (period.base ?? period).trials
export const teamNote = (plan: Plan, team: number): string => plan.teamNotes?.[team] ?? ''

/**
 * Each stage's lineup, worked out from its team and the stage's swaps. `slots` is only ever rebuilt by this, never edited,
 * so stages can't drift from the teams on page 1.
 */
export function deriveSlots(plan: Plan): Plan['slots'] {
  return Object.fromEntries(Object.entries(plan.slots).map(([stageId, arr]) => {
    const t = plan.stageTeams[stageId]
    const box = t === null || t === undefined ? undefined : plan.teams[t]
    const lineup = box && applySwaps(box, plan.stageSwaps?.[stageId])
    return [stageId, arr.map((_, i) => lineup?.[i] ?? null)]
  }))
}

/** Swaps that no longer fit the teams are dropped, then every stage's lineup is worked out again. */
export function settleStages(plan: Plan): Plan {
  const { stageSwaps: old, ...rest } = plan
  const stageSwaps = cleanSwaps(old, plan.teams, plan.stageTeams)
  const next: Plan = stageSwaps ? { ...rest, stageSwaps } : rest
  return { ...next, slots: deriveSlots(next) }
}

/** Team names trimmed and capped; returns undefined when every name is the default. */
function cleanNames(names: unknown[]): string[] | undefined {
  const out = names.map(n => (typeof n === 'string' ? n.trim().slice(0, TEAM_NAME_MAX) : ''))
  return out.some(Boolean) ? out : undefined
}

export function emptyPlan(period: Period, difficulty = '4'): Plan {
  const stages = period.difficulties[difficulty].stages
  const slots = Object.fromEntries(stages.map(s => [s.id, Array<string | null>(s.slots).fill(null)]))
  const route: Record<string, string> = {}
  for (const s of stages) if (s.routeGroup && !route[s.routeGroup]) route[s.routeGroup] = s.id
  const teams = emptyTeams(teamShape(period.difficulties[difficulty]))
  const stageTeams = Object.fromEntries(stages.map(s => [s.id, null]))
  return { v: 1, periodId: period.id, difficulty, roster: [], friend: null, slots, route, notes: {}, teams, stageTeams }
}

/** Team notes capped, line breaks turned into spaces (not trimmed: this runs on every keystroke); undefined when all empty. */
function cleanNotes(notes: unknown[]): string[] | undefined {
  const out = notes.map(n => (typeof n === 'string' ? n.replace(/\r?\n/g, ' ').slice(0, TEAM_NOTE_MAX) : ''))
  return out.some(Boolean) ? out : undefined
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
 * Checks the shape of a stored or shared plan and fits it to the period's current layout:
 * unknown stage ids are dropped, missing stages get empty slots. Character ids are kept as-is
 * (problems are flagged, never deleted). Returns null when the shape is wrong.
 */
export function normalizePlan(raw: unknown, period: Period): Plan | null {
  if (!isRecord(raw) || raw.v !== 1 || raw.periodId !== period.id) return null
  const difficulty = typeof raw.difficulty === 'string' ? raw.difficulty : '4'
  if (!Object.hasOwn(period.difficulties, difficulty)) return null
  if (!isStrArr(raw.roster) || !(raw.friend === null || typeof raw.friend === 'string')) return null
  if (!isRecord(raw.slots) || !isRecord(raw.route) || !isRecord(raw.notes)) return null
  const base = emptyPlan(period, difficulty)
  for (const s of period.difficulties[difficulty].stages) {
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
  const packed = packTeams([...raw.roster, ...(raw.friend ? [raw.friend] : [])], shape, start)
  // More boxes than teams = extras are on: always all of their places.
  const teams = packed.length > shape.count ? [...packed, ...emptyTeams({ ...shape, count: Math.max(0, shape.count + EXTRA_BOXES - packed.length) })] : packed
  const friend = raw.friend
  // Stages point to teams. Older plans stored a copy of each stage's characters: match each to its best team.
  const stageTeams = { ...base.stageTeams }
  if (isRecord(raw.stageTeams)) {
    for (const id of Object.keys(stageTeams)) {
      const t = raw.stageTeams[id]
      stageTeams[id] = Number.isInteger(t) && (t as number) >= 0 && (t as number) < shape.count ? (t as number) : null
    }
  } else {
    const legacy = Object.fromEntries(Object.keys(base.slots).map(id => {
      const arr = (raw.slots as Record<string, unknown>)[id]
      return [id, Array.isArray(arr) ? arr.map(x => (typeof x === 'string' && x ? x : null)) : []]
    }))
    Object.assign(stageTeams, matchStageTeams(legacy, teams.slice(0, shape.count)))
  }
  const teamNames = Array.isArray(raw.teamNames) ? cleanNames(raw.teamNames.slice(0, shape.count)) : undefined
  const teamNotes = Array.isArray(raw.teamNotes) ? cleanNotes(raw.teamNotes.slice(0, shape.count)) : undefined
  const bans = readBans(raw.bans)
  const enemies = bans && readEnemies(raw.enemies, period.difficulties[difficulty].stages)
  const specials = bans && readSpecials(raw.specials, period)
  const stageSwaps = readSwaps(raw.stageSwaps)
  const plan: Plan = { ...base, roster: rosterFromTeams(teams, friend), friend, teams, stageTeams, ...(stageSwaps ? { stageSwaps } : {}), ...(bans ? { bans } : {}), ...(enemies ? { enemies } : {}), ...(specials ? { specials } : {}), ...(friendE !== null ? { friendE } : {}), ...(teamNames ? { teamNames } : {}), ...(teamNotes ? { teamNotes } : {}), cones: readCones(raw.cones) }
  return settleStages(withCopies(plan, period, Array.isArray(raw.ownTrials) ? raw.ownTrials.filter((x): x is string => typeof x === 'string') : []))
}

export type PlanAction =
  | { type: 'toggleRoster'; charId: string }
  | { type: 'addToTeam'; charId: string; team?: number; spot?: number; asOwn?: boolean }
  | { type: 'swapIntoTeam'; charId: string; team: number; spot: number; asOwn?: boolean }
  | { type: 'moveTeamSpot'; from: SpotRef; to: SpotRef }
  | { type: 'clearRoster' }
  | { type: 'placeTeam'; team: number; stageId: string }
  | { type: 'clearStage'; stageId: string }
  | { type: 'renameTeam'; team: number; name: string }
  | { type: 'setTeamNote'; team: number; text: string }
  | { type: 'setFriend'; charId: string | null; team?: number }
  | { type: 'setFriendEidolon'; eidolon: number | null }
  | { type: 'setPlanCone'; charId: string; cone: Cone | null }
  | { type: 'setTrialCopy'; charId: string; own: boolean }
  | { type: 'setRoute'; group: string; stageId: string }
  | { type: 'setNote'; stageId: string; text: string }
  | { type: 'clearStages' }
  | { type: 'moveTeam'; from: string; to: string }
  | { type: 'swapTeams'; from: string; to: string }
  | { type: 'swapSlots'; from: SlotRef; to: SlotRef }
  | { type: 'resetStage'; stageId: string }
  | { type: 'setExtras'; on: boolean }
  | { type: 'placeExtra'; charId: string; to: SlotRef }
  | { type: 'setPath'; to: string }
  | { type: 'setBans'; bans: Bans }
  | { type: 'setEnemy'; stageId: string; enemy: CustomEnemy | null }
  | { type: 'resetEnemies' }
  /** null = back to the real period's list. */
  | { type: 'setSpecials'; kind: SpecialKind; ids: string[] | null }
  | { type: 'replace'; plan: Plan }

export interface PlanCtx { period: Period; catalog: Catalog; owned: Set<string> }

/** New teams, with the roster re-derived from them. */
const withTeams = (plan: Plan, teams: Teams): Plan => ({ ...plan, teams, roster: rosterFromTeams(teams, plan.friend) })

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
export function canAddToTeam(plan: Plan, period: Period, catalog: Catalog, owned: Set<string>, charId: string, team?: number, asOwn = false): Result {
  if (teamOf(plan.teams, charId)) return fail('Already in a team')
  const r = canAddToRoster(plan, period, charId, owned, catalog, asOwn)
  if (!r.ok) return r
  if (!spotFor(plan.teams, team)) return fail(team === undefined ? 'Every team is full' : team < teamsIn(plan, period) ? `Team ${team + 1} is full` : 'Extras are full')
  return OK
}

/** The plan with whoever sits in `at` taken out (roster or friend, and every stage). */
function withoutOccupant(plan: Plan, at: SpotRef, ctx: PlanCtx): Plan {
  const occupant = plan.teams[at.team]?.[at.spot]
  if (!occupant) return plan
  return reduceInner(ctx)(plan, occupant === plan.friend ? { type: 'setFriend', charId: null } : { type: 'toggleRoster', charId: occupant })
}

/** Can `charId` take spot `at`, sending its occupant (if any) back out of the roster? */
export function canSwapIntoTeam(plan: Plan, period: Period, catalog: Catalog, owned: Set<string>, charId: string, at: SpotRef, asOwn = false): Result {
  if (teamOf(plan.teams, charId)) return fail('Already in a team')
  return canAddToTeam(withoutOccupant(plan, at, { period, catalog, owned }), period, catalog, owned, charId, at.team, asOwn)
}

/** Enforces the rules: an action that breaks them returns the same plan object. Stage lineups are re-derived after every change. */
export function planReducer(ctx: PlanCtx) {
  const inner = reduceInner(ctx)
  return (plan: Plan, action: PlanAction): Plan => {
    const next = inner(plan, action)
    if (next === plan || action.type === 'replace') return next
    return settleStages(withCopies(next, ctx.period, next.ownTrials ?? []))
  }
}

/**
 * Keeps only own copies that are trial characters still in the roster, and light cones of the friend and
 * those trial characters (your own copy's too, for when it is switched back). Drops the fields when empty.
 */
function withCopies(plan: Plan, period: Period, ownIds: string[]): Plan {
  const { ownTrials: _old, cones: oldCones, ...rest } = plan
  const trials = trialsOf(plan, period)
  const trialIn = (id: string) => trials.includes(id) && plan.roster.includes(id)
  const ownTrials = [...new Set(ownIds)].filter(trialIn)
  const cones = pickCones(oldCones ?? {}, id => id === plan.friend || trialIn(id))
  return { ...rest, ...(ownTrials.length ? { ownTrials } : {}), ...(Object.keys(cones).length ? { cones } : {}) }
}

/** Can the trial character in your roster become your own copy? */
export function canUseOwnCopy(plan: Plan, period: Period, owned: Set<string>, charId: string): Result {
  if (!period.trials.includes(charId) || !plan.roster.includes(charId) || !owned.has(charId)) return fail('Not owned')
  const max = layoutOf(plan, period).roster
  // Your own copy always counts; the trial one may not.
  const next = { ...plan, ownTrials: [...(plan.ownTrials ?? []), charId] }
  return rosterCount(next, period) > max ? fail(`Roster full (${max}/${max})`) : OK
}

const hasStage = (plan: Plan, id: string) => id in plan.stageTeams
const withStageTeams = (plan: Plan, changes: Record<string, number | null>): Plan => ({ ...plan, stageTeams: { ...plan.stageTeams, ...changes } })

const teamBox = (plan: Plan, stageId: string) => {
  const t = plan.stageTeams[stageId]
  return t === null || t === undefined ? undefined : plan.teams[t]
}
const withSwaps = (plan: Plan, changes: Record<string, StageSwap[]>): Plan => ({ ...plan, stageSwaps: { ...plan.stageSwaps, ...changes } })

/** Can the characters at two stage places trade (or the first move into an empty place)? Gives the reason shown when not. */
export function canSwapSlots(plan: Plan, from: SlotRef, to: SlotRef, catalog: Catalog): Result {
  if (from.stageId === to.stageId) return fail('Pick a different stage')
  const a = plan.slots[from.stageId]
  const b = plan.slots[to.stageId]
  const moving = a?.[from.slot]
  if (!moving || !b || b[to.slot] === undefined) return fail('Nothing to swap')
  if (!teamBox(plan, to.stageId)) return fail(`Put a team on stage ${to.stageId} first`)
  const already = (id: string, stageId: string) => fail(`${catalog.get(id)?.name ?? id} is already on stage ${stageId}`)
  if (b.includes(moving)) return already(moving, to.stageId)
  const back = b[to.slot]
  if (back && a.includes(back)) return already(back, from.stageId)
  return OK
}

/** Can this extra stand in at a stage's place? Gives the reason shown when not. */
export function canPlaceExtra(plan: Plan, period: Period, charId: string, to: SlotRef, catalog: Catalog): Result {
  const at = teamOf(plan.teams, charId)
  if (!at || at.team < teamsIn(plan, period)) return fail('Not in your extras')
  const slots = plan.slots[to.stageId]
  if (slots?.[to.slot] === undefined) return fail('Nothing to swap')
  if (!teamBox(plan, to.stageId)) return fail(`Put a team on stage ${to.stageId} first`)
  return slots.includes(charId) ? fail(`${catalog.get(charId)?.name ?? charId} is already on stage ${to.stageId}`) : OK
}

function reduceInner(ctx: PlanCtx) {
  return (plan: Plan, action: PlanAction): Plan => {
    const { period, catalog, owned } = ctx
    const isTeam = (t: number) => !!plan.teams[t] && t < teamsIn(plan, period)
    switch (action.type) {
      case 'toggleRoster': {
        if (plan.roster.includes(action.charId)) {
          const at = teamOf(plan.teams, action.charId)
          return withTeams(plan, at ? setSpot(plan.teams, at, null) : plan.teams)
        }
        return reduceInner(ctx)(plan, { type: 'addToTeam', charId: action.charId })
      }
      case 'addToTeam': {
        if (!canAddToTeam(plan, period, catalog, owned, action.charId, action.team, action.asOwn).ok) return plan
        const at = spotFor(plan.teams, action.team, action.spot)!
        const next = withTeams(plan, setSpot(plan.teams, at, action.charId))
        return action.asOwn ? { ...next, ownTrials: [...(plan.ownTrials ?? []), action.charId] } : next
      }
      case 'swapIntoTeam': {
        const at = { team: action.team, spot: action.spot }
        if (plan.teams[at.team]?.[at.spot] === undefined) return plan
        if (!canSwapIntoTeam(plan, period, catalog, owned, action.charId, at, action.asOwn).ok) return plan
        return reduceInner(ctx)(withoutOccupant(plan, at, ctx), { type: 'addToTeam', charId: action.charId, team: at.team, spot: at.spot, asOwn: action.asOwn })
      }
      case 'moveTeamSpot': {
        const { from, to } = action
        const moving = plan.teams[from.team]?.[from.spot]
        if (!moving || plan.teams[to.team]?.[to.spot] === undefined || (from.team === to.team && from.spot === to.spot)) return plan
        const occupant = plan.teams[to.team][to.spot]
        return withTeams(plan, setSpot(setSpot(plan.teams, to, moving), from, occupant))
      }
      case 'clearRoster':
        return { ...plan, roster: [], friend: null, friendE: null, teams: plan.teams.map(box => box.map(() => null)) }
      case 'placeTeam':
        if (!isTeam(action.team) || !hasStage(plan, action.stageId)) return plan
        return withStageTeams(withSwaps(plan, { [action.stageId]: [] }), { [action.stageId]: action.team })
      case 'clearStage':
        return hasStage(plan, action.stageId) ? withStageTeams(withSwaps(plan, { [action.stageId]: [] }), { [action.stageId]: null }) : plan
      case 'moveTeam': {
        const { from, to } = action
        if (from === to || !hasStage(plan, from) || !hasStage(plan, to) || plan.stageTeams[from] === null) return plan
        return withStageTeams(withSwaps(plan, { [to]: plan.stageSwaps?.[from] ?? [], [from]: [] }), { [to]: plan.stageTeams[from], [from]: null })
      }
      case 'swapTeams': {
        const { from, to } = action
        if (from === to || !hasStage(plan, from) || !hasStage(plan, to)) return plan
        return withStageTeams(withSwaps(plan, { [to]: plan.stageSwaps?.[from] ?? [], [from]: plan.stageSwaps?.[to] ?? [] }),
          { [to]: plan.stageTeams[from], [from]: plan.stageTeams[to] })
      }
      case 'swapSlots': {
        const { from, to } = action
        if (!canSwapSlots(plan, from, to, catalog).ok) return plan
        const put = (at: SlotRef, id: string | null) => setPlace(teamBox(plan, at.stageId)!, plan.stageSwaps?.[at.stageId], at.slot, id)
        return withSwaps(plan, {
          [from.stageId]: put(from, plan.slots[to.stageId][to.slot]),
          [to.stageId]: put(to, plan.slots[from.stageId][from.slot]),
        })
      }
      case 'placeExtra': {
        const { charId, to } = action
        if (!canPlaceExtra(plan, period, charId, to, catalog).ok) return plan
        return withSwaps(plan, { [to.stageId]: setPlace(teamBox(plan, to.stageId)!, plan.stageSwaps?.[to.stageId], to.slot, charId) })
      }
      case 'setExtras': {
        if (action.on === hasExtras(plan, period)) return plan
        const shape = teamShape(layoutOf(plan, period))
        if (action.on) return { ...plan, teams: [...plan.teams, ...emptyTeams({ ...shape, count: EXTRA_BOXES })] }
        const teams = plan.teams.slice(0, teamsIn(plan, period))
        return withTeams(plan.friend && !teamOf(teams, plan.friend) ? { ...plan, friend: null, friendE: null } : plan, teams)
      }
      case 'resetStage':
        return plan.stageSwaps?.[action.stageId]?.length ? withSwaps(plan, { [action.stageId]: [] }) : plan
      case 'clearStages':
        return { ...plan, stageSwaps: undefined, stageTeams: Object.fromEntries(Object.keys(plan.stageTeams).map(k => [k, null])) }
      case 'renameTeam': {
        if (!isTeam(action.team)) return plan
        const names = plan.teams.map((_, t) => plan.teamNames?.[t] ?? '')
        names[action.team] = action.name
        const { teamNames: _old, ...rest } = plan
        const teamNames = cleanNames(names)
        return teamNames ? { ...rest, teamNames } : rest
      }
      case 'setTeamNote': {
        if (!isTeam(action.team)) return plan
        const notes = plan.teams.map((_, t) => teamNote(plan, t))
        notes[action.team] = action.text
        const { teamNotes: _old, ...rest } = plan
        const teamNotes = cleanNotes(notes)
        return teamNotes ? { ...rest, teamNotes } : rest
      }
      case 'setFriend': {
        const old = plan.friend
        const oldSpot = old ? teamOf(plan.teams, old) : null
        if (action.charId === null) {
          const teams = oldSpot ? setSpot(plan.teams, oldSpot, null) : plan.teams
          return { ...plan, friend: null, friendE: null, teams }
        }
        if (!canSetFriend(plan, period, action.charId, catalog).ok) return plan
        if (action.charId === plan.friend) return plan
        const id = action.charId
        const at = oldSpot ?? spotFor(plan.teams, action.team) ?? firstEmpty(plan.teams)
        const teams = at ? setSpot(plan.teams, at, id) : packTeams([id], teamShape(layoutOf(plan, period)), plan.teams)
        const stageSwaps = renameInSwaps(plan.stageSwaps, x => (x === old ? id : x))
        return { ...plan, friend: id, friendE: null, teams, stageSwaps }
      }
      case 'setFriendEidolon': {
        const e = action.eidolon
        if (!plan.friend || (e !== null && !(Number.isInteger(e) && e >= 0 && e <= 6))) return plan
        return { ...plan, friendE: e }
      }
      case 'setPlanCone':
        return { ...plan, cones: withCone(plan.cones ?? {}, action.charId, action.cone) }
      case 'setTrialCopy': {
        if (action.own && !canUseOwnCopy(plan, period, owned, action.charId).ok) return plan
        const others = (plan.ownTrials ?? []).filter(id => id !== action.charId)
        return { ...plan, ownTrials: action.own ? [...others, action.charId] : others }
      }
      case 'setRoute': {
        const ok = layoutOf(plan, period).stages.some(s => s.id === action.stageId && s.routeGroup === action.group)
        return ok ? { ...plan, route: { ...plan.route, [action.group]: action.stageId } } : plan
      }
      case 'setNote':
        return { ...plan, notes: { ...plan.notes, [action.stageId]: action.text.slice(0, NOTE_MAX) } }
      case 'setPath': {
        // Swaps your own Trailblazer or March 7th for another released path in the same spot, so its stages keep it.
        const to = catalog.get(action.to)
        const from = to && multiPathName(to) && plan.roster.find(id => multiPathName(catalog.get(id)) === multiPathName(to))
        const at = from ? teamOf(plan.teams, from) : null
        // An old plan can already hold both paths.
        if (!to || !from || !at || rosterMembers(plan).includes(to.id)) return plan
        if (!owned.has(to.id) || !canPlace(to.id, period, catalog).ok || !pathsOf(catalog, to).includes(to)) return plan
        // You switch to your own copy of the path, also when it is a Trial.
        const ownTrials = [...(plan.ownTrials ?? []), to.id]
        return withTeams({ ...plan, ownTrials, stageSwaps: renameInSwaps(plan.stageSwaps, x => (x === from ? to.id : x)) }, setSpot(plan.teams, at, to.id))
      }
      case 'setBans':
        return plan.bans ? { ...plan, bans: readBans(action.bans) } : plan
      case 'setEnemy':
      case 'resetEnemies': {
        if (!plan.bans) return plan
        const { enemies: old, ...rest } = plan
        const enemies = action.type === 'setEnemy' && readEnemies({ ...old, [action.stageId]: action.enemy }, layoutOf(plan, period).stages)
        return enemies ? { ...rest, enemies } : rest
      }
      case 'setSpecials': {
        if (!plan.bans) return plan
        const { specials: old, ...rest } = plan
        const specials = readSpecials({ ...old, [action.kind]: action.ids }, period.base ?? period)
        const next: Plan = specials ? { ...rest, specials } : rest
        // Someone you own who becomes a Trial stays your own copy.
        const before = trialsOf(plan, period)
        const own = trialsOf(next, period).filter(id => !before.includes(id) && plan.roster.includes(id) && owned.has(id) && !catalog.get(id)?.preview)
        return own.length ? { ...next, ownTrials: [...(plan.ownTrials ?? []), ...own] } : next
      }
      case 'replace':
        return action.plan
    }
  }
}
