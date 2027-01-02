import LZString from 'lz-string'
import { eligibility } from '../rules/eligibility'
import { findProblems } from '../rules/problems'
import { fx, fxIds, fxPlan } from '../test/fixtures'
import { withBans, type Bans } from './bans'
import { normalizePlan, planReducer, type Plan, type PlanAction } from './plan'
import { decodePlan, encodePlan, unpack } from './share'
import { readSpecials, type Specials } from './specials'
import { loadCustomPlan, loadPlan, savePlan } from './storage'

// The fixture period has 1 of each: robin is the Trial, ff Fortune, sw999 (Imaginary, banned) Fairwind.
const none: Bans = { elements: [], paths: [] }
const banned: Bans = { elements: ['Imaginary'], paths: [] }
const big = { ...fx.period, trials: ['robin', 'c01', 'c02'] }
const custom = (specials?: unknown, over: Partial<Plan> = {}) => normalizePlan({ ...fxPlan({ bans: none, ...over }), specials }, fx.period)!
/** Runs the action the way the site does: against the plan's own custom period. */
const run = (plan: Plan, action: PlanAction, owned: string[] = [], catalog = fx.catalog) =>
  planReducer({ period: withBans(fx.period, plan.bans, plan.enemies, plan.specials), catalog, owned: new Set(owned) })(plan, action)
const setTrials = (ids: string[] | null): PlanAction => ({ type: 'setSpecials', kind: 'trials', ids })
const problems = (plan: Plan, owned: string[] = []) =>
  findProblems(plan, withBans(fx.period, plan.bans, plan.enemies, plan.specials), fx.catalog, new Set(owned)).map(p => p.kind)

test('withBans swaps in only the changed lists, remembers the real period and leaves it alone', () => {
  const before = structuredClone(fx.period)
  const p = withBans(fx.period, banned, undefined, { trials: ['danheng'], fairwind: [] })
  expect(p).toMatchObject({ trials: ['danheng'], fortune: ['ff'], fairwind: [] })
  expect(p.base).toBe(fx.period)
  expect(eligibility('danheng', p, fx.catalog).ok).toBe(true)
  expect(eligibility('sw999', p, fx.catalog).ok).toBe(false)
  expect(fx.period).toEqual(before)
  expect(withBans(fx.period, undefined, undefined, { trials: [] })).toBe(fx.period)
})

test('readSpecials drops junk, repeats, anything over the limit and lists that changed nothing', () => {
  expect(readSpecials({ trials: [5, null, 'kafka', 'kafka', '', 'ff'], fortune: 'x', fairwind: [], other: ['kafka'] }, big)).toEqual({ trials: ['kafka', 'ff'], fairwind: [] })
  expect(readSpecials({ trials: fxIds(30) }, big)).toEqual({ trials: ['c01', 'c02', 'c03'] })
  expect(readSpecials({ trials: ['c02', 'robin', 'c01'], fortune: ['ff'] }, big)).toBeUndefined()
  for (const bad of [undefined, null, 'x', 5, [], {}]) expect(readSpecials(bad, big)).toBeUndefined()
})

test('setSpecials changes and resets one list; a real plan ignores it', () => {
  const real = fxPlan({})
  expect(run(real, setTrials(['kafka']))).toBe(real)
  const both = run(run(custom(), setTrials(['kafka'])), { type: 'setSpecials', kind: 'fortune', ids: [] })
  expect(both.specials).toEqual({ trials: ['kafka'], fortune: [] })
  const one = run(both, setTrials(null))
  expect(one.specials).toEqual({ fortune: [] })
  expect(run(one, { type: 'setSpecials', kind: 'fortune', ids: null })).not.toHaveProperty('specials')
})

describe('characters already in a team', () => {
  const withRobin = (over: Partial<Plan> = {}) => custom(undefined, { roster: ['robin'], ...over })

  test('no longer a Trial, owned: becomes your own copy', () => {
    const next = run(withRobin(), setTrials([]), ['robin'])
    expect(next.roster).toEqual(['robin'])
    expect(next).not.toHaveProperty('ownTrials')
    expect(problems(next, ['robin'])).toEqual([])
  })
  test('no longer a Trial, not owned: stays, marked as not owned', () => {
    const next = run(withRobin(), setTrials([]))
    expect(next.roster).toEqual(['robin'])
    expect(problems(next)).toEqual(['notOwned'])
  })
  test('becomes a Trial, owned: stays your own copy', () => {
    expect(run(custom(undefined, { roster: ['kafka'] }), setTrials(['kafka']), ['kafka']).ownTrials).toEqual(['kafka'])
  })
  test('the same when the list is reset', () => {
    const next = run(custom({ trials: [] }, { roster: ['robin'] }), setTrials(null), ['robin'])
    expect(next.ownTrials).toEqual(['robin'])
  })
  test('becomes a Trial, not owned: the trial version', () => {
    const next = run(custom(undefined, { roster: ['kafka'] }), setTrials(['kafka']))
    expect(next).not.toHaveProperty('ownTrials')
    expect(problems(next)).toEqual([])
  })
  test('an upcoming character who becomes a Trial is never your own copy', () => {
    const soon = new Map(fx.catalog).set('kafka', { ...fx.catalog.get('kafka')!, preview: '9.9' })
    expect(run(custom(undefined, { roster: ['kafka'] }), setTrials(['kafka']), ['kafka'], soon)).not.toHaveProperty('ownTrials')
  })
  test('no longer Fairwind while banned: stays, marked', () => {
    const next = run(custom(undefined, { roster: ['sw999'], bans: banned }), { type: 'setSpecials', kind: 'fairwind', ids: [] }, ['sw999'])
    expect(next.roster).toEqual(['sw999'])
    expect(problems(next, ['sw999'])).toEqual(['banned'])
  })
})

test('a reload keeps own copies and the trial light cones of custom Trials', () => {
  const cone = { id: '23000', s: 1 }
  let plan = custom({ trials: ['kafka'] }, { roster: ['kafka'] })
  plan = { ...plan, cones: { kafka: cone }, ownTrials: ['kafka'] } as Plan
  savePlan(plan)
  expect(loadCustomPlan(fx.period)).toMatchObject({ specials: { trials: ['kafka'] }, ownTrials: ['kafka'], cones: { kafka: cone } })
  // Saving a shared plan and showing the extras run against the real period.
  const extras = planReducer({ period: fx.period, catalog: fx.catalog, owned: new Set() })(plan, { type: 'setExtras', on: true })
  expect(extras).toMatchObject({ ownTrials: ['kafka'], cones: { kafka: cone } })
})

test('a real plan never carries lists, whoever wrote the file', () => {
  const specials: Specials = { trials: ['kafka'] }
  expect(normalizePlan({ ...fxPlan({}), specials }, fx.period)).not.toHaveProperty('specials')
  localStorage.setItem('iop.plan.v1.fx', JSON.stringify(custom(specials)))
  expect(loadPlan(fx.period)).not.toHaveProperty('specials')
})

test('share links carry them; links without them open as before', () => {
  const specials: Specials = { trials: ['kafka'], fairwind: [] }
  expect(decodePlan(encodePlan(custom(specials), null), [fx.period])!.specials).toEqual(specials)
  const old = encodePlan(custom(), null)
  expect(unpack(old)).not.toHaveProperty('sp')
  expect(decodePlan(old, [fx.period])).not.toHaveProperty('specials')
  for (const sp of ['junk', 7, { trials: { 0: 'kafka' } }]) {
    const broken = LZString.compressToEncodedURIComponent(JSON.stringify({ ...unpack(old), sp }))
    expect(decodePlan(broken, [fx.period])).not.toHaveProperty('specials')
  }
})
