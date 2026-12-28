import LZString from 'lz-string'
import { fx, fxPlan } from '../test/fixtures'
import { withBans, type Bans } from './bans'
import type { CustomEnemies } from './enemies'
import { normalizePlan, planReducer } from './plan'
import { decodePlan, encodePlan, unpack } from './share'
import { loadCustomPlan, loadPlan, savePlan } from './storage'

const none: Bans = { elements: [], paths: [] }
const mine: CustomEnemies = { 1: 'nikador', 12: { name: 'New boss', weaknesses: ['Ice'] } }
const custom = (enemies?: unknown) => normalizePlan({ ...fxPlan({ bans: none }), enemies }, fx.period)!
const stage = (p: typeof fx.period, id: string) => p.difficulties['4'].stages.find(s => s.id === id)!
const reduce = planReducer({ period: fx.period, catalog: fx.catalog, owned: new Set<string>() })

test('withBans swaps in only the chosen enemies and leaves the real period alone', () => {
  const before = structuredClone(fx.period)
  const p = withBans(fx.period, none, mine)
  expect(stage(p, '1')).toMatchObject({ type: 'normal', enemy: { name: 'Nikador', icon: 'nikador.webp', weaknesses: ['Ice', 'Lightning', 'Quantum'] } })
  expect(stage(p, '12').enemy).toEqual({ name: 'New boss', icon: 'unknown.svg', weaknesses: ['Ice'] })
  expect(stage(p, '3')).toEqual(stage(fx.period, '3'))
  expect(p.enemyStatsUnconfirmed).toBe(true)
  expect(fx.period).toEqual(before)
})

test('a "?" enemy without a name is called Unknown enemy', () => {
  expect(stage(withBans(fx.period, none, { 1: { name: '  ', weaknesses: [] } }), '1').enemy!.name).toBe('Unknown enemy')
})

test('setEnemy sets and clears one stage, resetEnemies clears all, a real plan ignores both', () => {
  const real = fxPlan({})
  expect(reduce(real, { type: 'setEnemy', stageId: '1', enemy: 'nikador' })).toBe(real)
  const one = reduce(custom(), { type: 'setEnemy', stageId: '1', enemy: 'nikador' })
  const two = reduce(one, { type: 'setEnemy', stageId: '12', enemy: { name: 'New boss', weaknesses: ['Ice'] } })
  expect(two.enemies).toEqual(mine)
  expect(reduce(two, { type: 'setEnemy', stageId: '12', enemy: null }).enemies).toEqual({ 1: 'nikador' })
  expect(reduce(one, { type: 'setEnemy', stageId: '1', enemy: null })).not.toHaveProperty('enemies')
  expect(reduce(two, { type: 'resetEnemies' })).not.toHaveProperty('enemies')
})

test('bad saved or shared enemies are dropped or trimmed', () => {
  const long = 'x'.repeat(5000)
  expect(custom({ 99: 'nikador', 1: 'nobody', 2: 5, 3: null, 4: ['x'], 5: { name: 7, weaknesses: 'Ice' }, 6: { name: `a\n${long}`, weaknesses: ['Lava', 'Wind', 'Ice', 'Ice'] } }).enemies)
    .toEqual({ 5: { name: '', weaknesses: [] }, 6: { name: `a ${'x'.repeat(38)}`, weaknesses: ['Ice', 'Wind'] } })
  for (const bad of [undefined, null, 'x', [], {}, { 1: 'nobody' }]) expect(custom(bad)).not.toHaveProperty('enemies')
})

test('a plan without custom bans never carries enemies', () => {
  expect(normalizePlan({ ...fxPlan({}), enemies: mine }, fx.period)).not.toHaveProperty('enemies')
})

test('share links carry them; links without them open as before', () => {
  expect(decodePlan(encodePlan(custom(mine), null), [fx.period])!.enemies).toEqual(mine)
  const old = encodePlan(custom(), null)
  expect(unpack(old)).not.toHaveProperty('en')
  expect(decodePlan(old, [fx.period])).not.toHaveProperty('enemies')
  const broken = LZString.compressToEncodedURIComponent(JSON.stringify({ ...unpack(old), en: 'junk' }))
  expect(decodePlan(broken, [fx.period])).not.toHaveProperty('enemies')
})

test('saved with the custom plan, never read into the real one', () => {
  savePlan(custom(mine))
  expect(loadCustomPlan(fx.period)!.enemies).toEqual(mine)
  localStorage.setItem('iop.plan.v1.fx', JSON.stringify(custom(mine)))
  expect(loadPlan(fx.period)).not.toHaveProperty('enemies')
})
