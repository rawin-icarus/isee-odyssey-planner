import { fx, fxIds, fxPlan, withStages } from '../test/fixtures'
import { isPlayed, planStatus, playedStages, timesUsed, usesLeft } from './stages'

const stages = fx.period.difficulties['4'].stages
const roster = ['kafka', 'ff', ...fxIds(10)]
const base = fxPlan({ roster })
const kafkaIn12and7B = withStages(base, { '1': 0, '2': 0, '7B': 0 })

test('route picks one fork stage', () => {
  expect(playedStages(stages, { '7': '7B' }).map(s => s.id)).toEqual(['1', '2', '3', '4', '5', '6', '7B', '8', '9', '10', '11', '12'])
})
test('default route is first of group', () => {
  expect(playedStages(stages, {}).map(s => s.id)).toContain('7A')
  expect(playedStages(stages, {}).map(s => s.id)).not.toContain('7B')
})
test('isPlayed follows the route', () => {
  expect(isPlayed('7B', kafkaIn12and7B, fx.period)).toBe(false)
  expect(isPlayed('3', kafkaIn12and7B, fx.period)).toBe(true)
})
test('unchosen route does not use a slot', () => {
  expect(timesUsed(kafkaIn12and7B, fx.period, 'kafka')).toBe(2)
  expect(usesLeft(kafkaIn12and7B, fx.period, 'kafka')).toBe(0)
})
test('route switch recounts', () => {
  expect(usesLeft({ ...kafkaIn12and7B, route: { '7': '7B' } }, fx.period, 'kafka')).toBe(-1)
})
test('status counts', () => {
  const plan = withStages(fxPlan({ roster: fxIds(5) }), { '1': 0 })
  expect(planStatus(plan, fx.period)).toEqual({ filled: 1, total: 12, emptySlots: 44, unused: ['c05'] })
})
