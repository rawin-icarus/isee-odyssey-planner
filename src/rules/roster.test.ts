import { fx, fxIds, fxPlan } from '../test/fixtures'
import { canAddToRoster, canSetFriend, layoutOf, rosterCount, rosterMembers, rosterPool } from './roster'

const owned = new Set(['kafka', 'danheng', 'topaz', ...fxIds(30)])

test('layoutOf picks the plan difficulty', () => {
  expect(layoutOf(fxPlan(), fx.period).roster).toBe(24)
})
test('owned trial counts once in pool', () => {
  const pool = rosterPool(new Set(['robin', 'kafka']), fx.period)
  expect(pool.filter(id => id === 'robin')).toHaveLength(1)
  expect(pool).toContain('kafka')
})
test('roster members include the friend', () => {
  expect(rosterMembers(fxPlan({ roster: ['kafka'], friend: 'ff' }))).toEqual(['kafka', 'ff'])
})
test('25th pick rejected', () => {
  const plan = fxPlan({ roster: fxIds(24) })
  expect(canAddToRoster(plan, fx.period, 'kafka', owned, fx.catalog)).toEqual({ ok: false, reason: 'Roster full (24/24)' })
})
test('friend counts toward roster', () => {
  expect(rosterCount(fxPlan({ roster: fxIds(23), friend: 'kafka' }), fx.period)).toBe(24)
})
test('trials do not count when the flag is off', () => {
  const period = { ...fx.period, rules: { ...fx.period.rules, trialsCountTowardRoster: false } }
  expect(rosterCount(fxPlan({ roster: ['robin', 'kafka'] }), period)).toBe(1)
})
test('banned pick rejected with reason', () => {
  expect(canAddToRoster(fxPlan(), fx.period, 'danheng', owned, fx.catalog)).toEqual({ ok: false, reason: 'Imaginary is banned' })
})
test('unowned trial can be added', () => {
  expect(canAddToRoster(fxPlan(), fx.period, 'robin', new Set(), fx.catalog).ok).toBe(true)
})
test('unowned non-trial rejected', () => {
  expect(canAddToRoster(fxPlan(), fx.period, 'ff', new Set(), fx.catalog)).toEqual({ ok: false, reason: 'Not owned' })
})
test('cannot add the friend pick again', () => {
  expect(canAddToRoster(fxPlan({ friend: 'kafka' }), fx.period, 'kafka', owned, fx.catalog))
    .toEqual({ ok: false, reason: 'Already your friend pick' })
})
test('banned friend rejected, fairwind friend ok', () => {
  expect(canSetFriend(fxPlan(), fx.period, 'topaz', fx.catalog)).toEqual({ ok: false, reason: 'The Hunt is banned' })
  expect(canSetFriend(fxPlan(), fx.period, 'sw999', fx.catalog).ok).toBe(true)
})
test('banned friend allowed when the friend ignores rules', () => {
  const period = { ...fx.period, rules: { ...fx.period.rules, friendObeysRules: false } }
  expect(canSetFriend(fxPlan(), period, 'topaz', fx.catalog).ok).toBe(true)
})
test('friend already in roster rejected', () => {
  expect(canSetFriend(fxPlan({ roster: ['kafka'] }), fx.period, 'kafka', fx.catalog))
    .toEqual({ ok: false, reason: 'Already in your roster' })
})
test('friend rejected when roster is full', () => {
  expect(canSetFriend(fxPlan({ roster: fxIds(24) }), fx.period, 'kafka', fx.catalog))
    .toEqual({ ok: false, reason: 'Roster full (24/24)' })
})
test('replacing an existing friend is fine on a full roster', () => {
  expect(canSetFriend(fxPlan({ roster: fxIds(23), friend: 'ff' }), fx.period, 'kafka', fx.catalog).ok).toBe(true)
})

test('when trials do not count toward the roster, your own copy of a trial character still counts', () => {
  const period = { ...fx.period, rules: { ...fx.period.rules, trialsCountTowardRoster: false } }
  expect(rosterCount(fxPlan({ roster: ['robin', 'kafka'] }), period)).toBe(1)
  expect(rosterCount({ ...fxPlan({ roster: ['robin', 'kafka'] }), ownTrials: ['robin'] }, period)).toBe(2)
})

test('an upcoming character cannot be the friend pick: nobody can lend them before their patch', () => {
  const pre = { id: 'pre-x', name: 'Pre X', rarity: 5 as const, element: 'Ice' as const, path: 'Harmony' as const, icon: '', preview: '4.8' }
  const cat = new Map([...fx.catalog, [pre.id, pre]])
  expect(canSetFriend(fxPlan(), fx.period, 'pre-x', cat)).toEqual({ ok: false, reason: "Pre X isn't out until 4.8, so no friend can lend them yet" })
})
