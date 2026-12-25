import { expect, test } from 'vitest'
import { fx, fxIds, fxPlan } from '../test/fixtures'
import { hasExtras, layoutOf } from '../rules/roster'
import { usesLeft } from '../rules/stages'
import { boxName, canAddToTeam, canPlaceExtra, normalizePlan, planReducer, type Plan, type PlanAction } from './plan'
import { decodePlan, encodePlan } from './share'

const { period, catalog } = fx
const owned = new Set(catalog.keys())
const run = (plan: Plan, ...actions: PlanAction[]) => actions.reduce(planReducer({ period, catalog, owned }), plan)
const add = (...ids: string[]): PlanAction[] => ids.map(charId => ({ type: 'toggleRoster', charId }))
const reload = (plan: Plan) => normalizePlan(JSON.parse(JSON.stringify(plan)), period)!
const viaLink = (plan: Plan) => decodePlan(encodePlan(plan, null), [period])!

const FULL = fxPlan({ roster: fxIds(24) })
const ON = run(FULL, { type: 'setExtras', on: true })
/** Team 1 on stages 1 and 2, c25 in the extras. */
const PLACED = run(ON, ...add('c25'), { type: 'placeTeam', team: 0, stageId: '1' }, { type: 'placeTeam', team: 0, stageId: '2' })
const STOOD_IN = run(PLACED, { type: 'placeExtra', charId: 'c25', to: { stageId: '1', slot: 0 } })
const TEAM_1 = ['c01', 'c02', 'c03', 'c04']

test('extras are off by default', () => {
  expect(hasExtras(FULL, period)).toBe(false)
  expect(layoutOf(FULL, period).roster).toBe(24)
})

test('turning extras on adds 8 places after the teams', () => {
  expect(hasExtras(ON, period)).toBe(true)
  expect(ON.teams.slice(6)).toEqual([[null, null, null, null], [null, null, null, null]])
  expect(ON.teams.slice(0, 6)).toEqual(FULL.teams)
  expect(layoutOf(ON, period).roster).toBe(32)
  expect(run(ON, { type: 'setExtras', on: true })).toBe(ON)
  expect(run(FULL, { type: 'setExtras', on: false })).toBe(FULL)
})

test('new characters fill the teams first, then the extras', () => {
  expect(run(ON, ...add('c25')).teams[6][0]).toBe('c25')
  expect(run(ON, ...add('c06', 'c25')).teams[1][1]).toBe('c25')
})

test('the 33rd character is refused', () => {
  const plan = run(ON, ...add('c25', 'c26', 'c27', 'c28', 'c29', 'c30', 'kafka', 'ff'))
  expect(plan.roster).toHaveLength(32)
  expect(canAddToTeam(plan, period, catalog, owned, 'robin')).toEqual({ ok: false, reason: 'Roster full (32/32)' })
})

test('a full extras box says so', () => {
  const plan = run(ON, ...add('c25', 'c26', 'c27', 'c28'))
  expect(canAddToTeam(plan, period, catalog, owned, 'c29', 6)).toEqual({ ok: false, reason: 'Extras are full' })
  expect(boxName(plan, period, 6)).toBe('Extras')
  expect(boxName(plan, period, 5)).toBe('Team 6')
})

test('turning extras off takes the characters in them out of the roster', () => {
  const plan = run(ON, ...add('c25', 'c26'), { type: 'setExtras', on: false })
  expect(plan.teams).toEqual(FULL.teams)
  expect(plan.roster).toEqual(fxIds(24))
})

test('turning extras off clears a friend who sits there', () => {
  const plan = run(ON, { type: 'setFriend', charId: 'kafka' }, { type: 'setFriendEidolon', eidolon: 2 })
  expect(plan.teams[6][0]).toBe('kafka')
  expect(run(plan, { type: 'setExtras', on: false })).toMatchObject({ friend: null, friendE: null })
})

test('turning extras off keeps a friend who is in a team', () => {
  const plan = run(fxPlan({ friend: 'kafka' }), { type: 'setFriendEidolon', eidolon: 2 }, { type: 'setExtras', on: true }, { type: 'setExtras', on: false })
  expect(plan).toMatchObject({ friend: 'kafka', friendE: 2 })
})

test('an extra stands in on one stage only, and the replaced character gets that use back', () => {
  expect(STOOD_IN.slots['1']).toEqual(['c25', 'c02', 'c03', 'c04'])
  expect(STOOD_IN.slots['2']).toEqual(TEAM_1)
  expect(usesLeft(STOOD_IN, period, 'c01')).toBe(1)
  expect(usesLeft(STOOD_IN, period, 'c25')).toBe(1)
})

test('Reset puts the team back', () => {
  expect(run(STOOD_IN, { type: 'resetStage', stageId: '1' }).slots['1']).toEqual(TEAM_1)
})

test('turning extras off while one stands in gives the stage back to its team', () => {
  const plan = run(STOOD_IN, { type: 'setExtras', on: false })
  expect(plan.slots['1']).toEqual(TEAM_1)
  expect(plan.stageSwaps).toBeUndefined()
})

test.each([
  ['a stage without a team', 'c25', { stageId: '3', slot: 0 }, 'Put a team on stage 3 first'],
  ['someone already on the stage', 'c25', { stageId: '1', slot: 1 }, 'c25-name is already on stage 1'],
  ['someone in a team', 'c05', { stageId: '1', slot: 0 }, 'Not in your extras'],
  ['a slot that does not exist', 'c25', { stageId: '2', slot: 9 }, 'Nothing to swap'],
])('placing an extra is refused with a reason: %s', (_, charId, to, reason) => {
  expect(canPlaceExtra(STOOD_IN, period, charId, to, catalog)).toEqual({ ok: false, reason })
  expect(run(STOOD_IN, { type: 'placeExtra', charId, to })).toBe(STOOD_IN)
})

test('extras are not a team: they cannot be placed, renamed or given a note', () => {
  const plan = run(ON, ...add('c25'))
  expect(run(plan, { type: 'placeTeam', team: 6, stageId: '1' })).toBe(plan)
  expect(run(plan, { type: 'renameTeam', team: 6, name: 'Bench' })).toBe(plan)
  expect(run(plan, { type: 'setTeamNote', team: 6, text: 'hi' })).toBe(plan)
})

test('extras that are on but empty stay on after a reload and through a link', () => {
  expect(reload(ON).teams).toHaveLength(8)
  expect(viaLink(ON).teams).toHaveLength(8)
  expect(viaLink(FULL).teams).toHaveLength(6)
})

test('a stand-in survives a reload and a link', () => {
  expect(reload(STOOD_IN).slots['1']).toEqual(STOOD_IN.slots['1'])
  expect(viaLink(STOOD_IN).slots['1']).toEqual(STOOD_IN.slots['1'])
})

test('a saved stage that points at the extras opens empty', () => {
  const raw = { ...PLACED, stageTeams: { ...PLACED.stageTeams, 1: 6 } }
  expect(reload(raw).stageTeams['1']).toBeNull()
})

test('an old plan with more than 24 opens with extras, nobody dropped', () => {
  const plan = reload({ ...fxPlan({ roster: fxIds(25) }), teams: undefined } as unknown as Plan)
  expect(plan.teams).toHaveLength(8)
  expect(plan.roster).toEqual(fxIds(25))
})
