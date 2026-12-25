import { catalog as real } from '../data/catalog'
import { multiPathName } from '../data/multiPath'
import type { Catalog, Character } from '../data/types'
import { planReducer, type Plan, type PlanAction } from '../plan/plan'
import { fx, fxPlan, withStages } from '../test/fixtures'
import { findProblems } from './problems'
import { canAddToRoster, canSetFriend } from './roster'

const upcoming: Character = { id: 'pre-tb', name: 'Trailblazer (Upcoming)', rarity: 5, element: 'Wind', path: 'Finality', icon: '', preview: '9.9' }
// The fixture catalog plus every real Trailblazer and March 7th card, and a made-up upcoming one. The fixture period bans Imaginary and The Hunt,
// so Harmony (8005/8006) and March 7th's The Hunt (1224) are banned.
const catalog: Catalog = new Map([...fx.catalog, ...[...real].filter(([, c]) => multiPathName(c)), ['pre-tb', upcoming]])
const owned = new Set(['kafka', 'ff', '8002', '8004', '8006', '8008', '8010', '1001', '1224'])
const reduce = (p: Plan, a: PlanAction) => planReducer({ period: fx.period, catalog, owned })(p, a)
const ONE = { ok: false, reason: 'Only one Trailblazer per roster' }

test('a second Trailblazer path is refused', () => {
  expect(canAddToRoster(fxPlan({ roster: ['8008'] }), fx.period, '8010', owned, catalog)).toEqual(ONE)
})
test('an upcoming Trailblazer counts as a Trailblazer', () => {
  expect(canAddToRoster(fxPlan({ roster: ['pre-tb'] }), fx.period, '8002', owned, catalog)).toEqual(ONE)
})
test('a Trailblazer friend pick blocks your own Trailblazer, and the other way round', () => {
  expect(canAddToRoster(fxPlan({ friend: '8008' }), fx.period, '8010', owned, catalog)).toEqual(ONE)
  expect(canSetFriend(fxPlan({ roster: ['8008'] }), fx.period, '8010', catalog)).toEqual(ONE)
})
test('other characters are not affected', () => {
  expect(canAddToRoster(fxPlan({ roster: ['8008'] }), fx.period, 'kafka', owned, catalog).ok).toBe(true)
})

const placed = () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[1] = ['kafka', 'ff', '8008', null]
  return withStages(fxPlan({ teams, roster: ['kafka', 'ff', '8008'] }), { '1': 1 })
}

test('setPath swaps in place: same spot, same stages', () => {
  const next = reduce(placed(), { type: 'setPath', to: '8010' })
  expect(next.teams[1]).toEqual(['kafka', 'ff', '8010', null])
  expect(next.roster).toEqual(['kafka', 'ff', '8010'])
  expect(next.stageTeams['1']).toBe(1)
  expect(next.slots['1']).toEqual(['kafka', 'ff', '8010', null])
})
test.each([
  ['a banned path', '8006'],
  ['an upcoming path', 'pre-tb'],
  ['an unowned path', '8001'],
  ['a non-Trailblazer', 'kafka'],
  ['the same path', '8008'],
])('setPath to %s changes nothing', (_, to) => {
  const plan = placed()
  expect(reduce(plan, { type: 'setPath', to })).toBe(plan)
})
test('setPath leaves a Trailblazer friend alone', () => {
  const plan = fxPlan({ friend: '8008' })
  expect(reduce(plan, { type: 'setPath', to: '8010' })).toBe(plan)
})

test('an old plan with two Trailblazers loads with one problem on the second', () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[0] = ['8008', '8010', null, null]
  const problems = findProblems(fxPlan({ teams, roster: ['8008', '8010'] }), fx.period, catalog, owned)
    .filter(p => p.kind === 'twoPaths')
  expect(problems).toEqual([{ kind: 'twoPaths', charId: '8010', message: 'Only one Trailblazer per roster' }])
})
test('changing the Trailblazer path keeps them where they were traded to on a single stage', () => {
  const start = placed()
  const tb = start.roster.find(id => id.startsWith('80'))!
  const stageId = Object.keys(start.slots).find(s => start.slots[s].includes(tb))!
  const other = Object.keys(start.slots).find(s => start.stageTeams[s] === null)!
  // A second team on another stage to trade with.
  const spare = start.teams.findIndex(box => box.every(id => id === null))
  const two = reduce(start, { type: 'placeTeam', team: spare, stageId: other })
  const moved = reduce(two, { type: 'swapSlots', from: { stageId, slot: start.slots[stageId].indexOf(tb) }, to: { stageId: other, slot: 0 } })
  expect(moved.slots[other][0]).toBe(tb)
  const next = reduce(moved, { type: 'setPath', to: '8010' })
  expect(next.slots[other][0]).toBe('8010')
  expect(next.slots[stageId]).toEqual(moved.slots[stageId])
})

const ONE_MARCH = { ok: false, reason: 'Only one March 7th per roster' }
// Only Quantum banned, so both March 7th paths are allowed.
const open = { ...fx.period, bannedElements: ['Quantum' as const], bannedPaths: [] }
const both = () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[0] = ['1224', 'kafka', null, null]
  teams[1] = ['1001', null, null, null]
  return fxPlan({ teams, roster: ['1224', 'kafka', '1001'] })
}

test('one March 7th per roster, friend included; a Trailblazer next to her is fine', () => {
  expect(canAddToRoster(fxPlan({ roster: ['1224'] }), open, '1001', owned, catalog)).toEqual(ONE_MARCH)
  expect(canAddToRoster(fxPlan({ friend: '1224' }), open, '1001', owned, catalog)).toEqual(ONE_MARCH)
  expect(canSetFriend(fxPlan({ roster: ['1001'] }), open, '1224', catalog)).toEqual(ONE_MARCH)
  expect(canAddToRoster(fxPlan({ roster: ['8008'] }), open, '1001', owned, catalog).ok).toBe(true)
})
test('setPath switches March 7th in place and leaves the Trailblazer alone', () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[1] = ['8008', '1001', null, null]
  const plan = withStages(fxPlan({ teams, roster: ['8008', '1001'] }), { '1': 1 })
  const next = planReducer({ period: open, catalog, owned })(plan, { type: 'setPath', to: '1224' })
  expect(next.teams[1]).toEqual(['8008', '1224', null, null])
  expect(next.slots['1']).toEqual(['8008', '1224', null, null])
  expect(reduce(plan, { type: 'setPath', to: '1224' })).toBe(plan) // The Hunt is banned here.
})
test('an old plan with both March 7ths loads with one problem, and setPath never makes the same card appear twice', () => {
  expect(findProblems(both(), open, catalog, owned).filter(p => p.kind === 'twoPaths'))
    .toEqual([{ kind: 'twoPaths', charId: '1001', message: 'Only one March 7th per roster' }])
  const plan = both()
  expect(reduce(plan, { type: 'setPath', to: '1001' })).toBe(plan)
})
test('setPath to the path the friend lends changes nothing', () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[0] = ['1224', '1001', null, null]
  const plan = fxPlan({ teams, roster: ['1224'], friend: '1001' })
  expect(reduce(plan, { type: 'setPath', to: '1001' })).toBe(plan)
})
test('one Trailblazer and one March 7th is no problem', () => {
  expect(findProblems(fxPlan({ roster: ['8008', '1001'] }), fx.period, catalog, owned)).toEqual([])
})
