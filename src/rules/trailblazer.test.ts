import { catalog as real } from '../data/catalog'
import { isTrailblazer } from '../data/trailblazer'
import type { Catalog } from '../data/types'
import { planReducer, type Plan, type PlanAction } from '../plan/plan'
import { fx, fxPlan, withStages } from '../test/fixtures'
import { findProblems } from './problems'
import { canAddToRoster, canSetFriend } from './roster'

// The fixture catalog plus every real Trailblazer card. The fixture period bans Imaginary, so Harmony (8005/8006) is banned.
const catalog: Catalog = new Map([...fx.catalog, ...[...real].filter(([, c]) => isTrailblazer(c))])
const owned = new Set(['kafka', 'ff', '8002', '8004', '8006', '8008', '8010'])
const reduce = (p: Plan, a: PlanAction) => planReducer({ period: fx.period, catalog, owned })(p, a)
const ONE = { ok: false, reason: 'Only one Trailblazer per roster' }

test('a second Trailblazer path is refused', () => {
  expect(canAddToRoster(fxPlan({ roster: ['8008'] }), fx.period, '8010', owned, catalog)).toEqual(ONE)
})
test('the upcoming Finality Trailblazer counts as a Trailblazer', () => {
  expect(canAddToRoster(fxPlan({ roster: ['pre-tb-finality'] }), fx.period, '8002', owned, catalog)).toEqual(ONE)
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

test('setTrailblazerPath swaps in place: same spot, same stages', () => {
  const next = reduce(placed(), { type: 'setTrailblazerPath', to: '8010' })
  expect(next.teams[1]).toEqual(['kafka', 'ff', '8010', null])
  expect(next.roster).toEqual(['kafka', 'ff', '8010'])
  expect(next.stageTeams['1']).toBe(1)
  expect(next.slots['1']).toEqual(['kafka', 'ff', '8010', null])
})
test.each([
  ['a banned path', '8006'],
  ['the upcoming Finality card', 'pre-tb-finality'],
  ['an unowned path', '8001'],
  ['a non-Trailblazer', 'kafka'],
  ['the same path', '8008'],
])('setTrailblazerPath to %s changes nothing', (_, to) => {
  const plan = placed()
  expect(reduce(plan, { type: 'setTrailblazerPath', to })).toBe(plan)
})
test('setTrailblazerPath leaves a Trailblazer friend alone', () => {
  const plan = fxPlan({ friend: '8008' })
  expect(reduce(plan, { type: 'setTrailblazerPath', to: '8010' })).toBe(plan)
})

test('an old plan with two Trailblazers loads with one problem on the second', () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[0] = ['8008', '8010', null, null]
  const problems = findProblems(fxPlan({ teams, roster: ['8008', '8010'] }), fx.period, catalog, owned)
    .filter(p => p.kind === 'twoTrailblazers')
  expect(problems).toEqual([{ kind: 'twoTrailblazers', charId: '8010', message: 'Only one Trailblazer per roster' }])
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
  const next = reduce(moved, { type: 'setTrailblazerPath', to: '8010' })
  expect(next.slots[other][0]).toBe('8010')
  expect(next.slots[stageId]).toEqual(moved.slots[stageId])
})
