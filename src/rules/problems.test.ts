import { fx, fxIds, fxPlan, withSlots } from '../test/fixtures'
import { findProblems, problemsFor } from './problems'

test('keeps banned and unknown', () => {
  const plan = withSlots(fxPlan({ roster: ['danheng', 'ghost'] }), { '1': ['danheng', 'ghost'] })
  const before = structuredClone(plan)
  const problems = findProblems(plan, fx.period, fx.catalog)
  expect(problems.map(p => p.kind)).toEqual(expect.arrayContaining(['banned', 'unknown']))
  expect(problems.find(p => p.kind === 'banned')!.message).toBe('Imaginary is banned')
  expect(problems.find(p => p.kind === 'unknown')!.message).toBe('Character not in data (id ghost)')
  expect(plan).toEqual(before)
})
test('overUse after route switch', () => {
  const plan = withSlots(fxPlan({ roster: ['kafka'], route: { '7': '7B' } }), { '1': ['kafka'], '2': ['kafka'], '7B': ['kafka'] })
  const over = findProblems(plan, fx.period, fx.catalog).filter(p => p.kind === 'overUse')
  expect(over).toEqual([{ kind: 'overUse', charId: 'kafka', message: 'Used 3 times (max 2)' }])
})
test('rosterOver', () => {
  // Past the 24 in teams there are 8 extras, so the limit is 32.
  const plan = fxPlan({ roster: [...fxIds(30), 'kafka', 'ff', 'robin'] })
  expect(findProblems(plan, fx.period, fx.catalog)).toContainEqual({ kind: 'rosterOver', message: 'Roster has 33 (max 32)' })
})
test('notOwned only for viewer', () => {
  const plan = fxPlan({ roster: ['kafka', 'robin'], friend: 'ff' })
  expect(findProblems(plan, fx.period, fx.catalog).some(p => p.kind === 'notOwned')).toBe(false)
  const notOwned = findProblems(plan, fx.period, fx.catalog, new Set()).filter(p => p.kind === 'notOwned')
  expect(notOwned).toEqual([{ kind: 'notOwned', charId: 'kafka', message: "You don't own this character" }])
})
test('clean plan has no problems', () => {
  const plan = withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] })
  expect(findProblems(plan, fx.period, fx.catalog, new Set(['kafka']))).toEqual([])
})
test('problemsFor finds one character\'s problems', () => {
  const ps = findProblems(fxPlan({ roster: ['danheng', 'kafka'] }), fx.period, fx.catalog)
  expect(problemsFor(ps, 'danheng').map(p => p.kind)).toEqual(['banned'])
  expect(problemsFor(ps, 'kafka')).toEqual([])
})

test('an upcoming character as the friend pick (e.g. from an old link) is flagged', () => {
  const pre = { id: 'pre-x', name: 'Pre X', rarity: 5 as const, element: 'Ice' as const, path: 'Harmony' as const, icon: '', preview: '4.8' }
  const cat = new Map([...fx.catalog, [pre.id, pre]])
  const problems = findProblems(fxPlan({ friend: 'pre-x' }), fx.period, cat, new Set(['pre-x']))
  expect(problems).toContainEqual({ kind: 'notOut', charId: 'pre-x', message: "Pre X isn't out until 4.8, so no friend can lend them yet" })
})
