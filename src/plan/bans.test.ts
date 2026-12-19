import { eligibility } from '../rules/eligibility'
import { fx, fxPlan } from '../test/fixtures'
import { periods } from '../data/periods'
import { catalog } from '../data/catalog'
import { bansOf, readBans, withBans } from './bans'
import { normalizePlan, planReducer } from './plan'
import { decodePlan, encodePlan } from './share'
import { loadCustomPlan, loadPlan, savePlan } from './storage'
import type { Bans } from './bans'

const p1 = periods.find(p => p.id === 'p1')!
const fire: Bans = { elements: ['Fire'], paths: [] }
const none: Bans = { elements: [], paths: [] }

test('custom bans replace the period bans; trials and Fairwind stay exempt', () => {
  const before = structuredClone(p1)
  const everything = withBans(p1, { elements: ['Physical', 'Fire', 'Ice', 'Lightning', 'Wind', 'Quantum', 'Imaginary'], paths: [] })
  expect(eligibility('1310', p1, catalog).ok).toBe(true)
  expect(eligibility('1310', withBans(p1, fire), catalog)).toMatchObject({ ok: false, reason: 'Fire is banned' })
  for (const id of [...p1.trials, ...p1.fairwind]) expect(eligibility(id, everything, catalog).ok).toBe(true)
  expect(everything).toMatchObject({ id: 'p1', name: 'Custom bans', status: 'custom' })
  expect(p1).toEqual(before)
  expect(withBans(p1)).toBe(p1)
})

test('readBans keeps one element and one path, drops junk, keeps empty bans, rejects other shapes', () => {
  expect(readBans({ elements: ['Lava', 3, 'Wind', 'Fire'], paths: ['Harmony', 'The Hunt'] })).toEqual({ elements: ['Wind'], paths: ['Harmony'] })
  expect(readBans({ elements: ['Fire'], paths: 'x' })).toEqual({ elements: ['Fire'], paths: [] })
  expect(readBans({ elements: [], paths: [] })).toEqual(none)
  for (const bad of [undefined, null, 'x', ['Fire']]) expect(readBans(bad)).toBeUndefined()
})

test('bansOf gives the period bans', () => {
  expect(bansOf(p1)).toEqual({ elements: ['Imaginary'], paths: ['The Hunt'] })
})

test('setBans keeps the teams and is ignored on a real plan', () => {
  const reduce = planReducer({ period: fx.period, catalog: fx.catalog, owned: new Set(['kafka']) })
  const real = fxPlan({ roster: ['kafka'] })
  expect(reduce(real, { type: 'setBans', bans: fire })).toBe(real)
  const next = reduce({ ...real, bans: none }, { type: 'setBans', bans: fire })
  expect(next.bans).toEqual(fire)
  expect(next.teams).toEqual(real.teams)
  expect(reduce(next, { type: 'setBans', bans: { elements: ['Wind', 'Ice'], paths: [] } }).bans!.elements).toEqual(['Wind'])
})

test('normalizePlan keeps bans, even empty ones', () => {
  expect(normalizePlan({ ...fxPlan({}), bans: none }, fx.period)!.bans).toEqual(none)
  expect(normalizePlan(fxPlan({}), fx.period)).not.toHaveProperty('bans')
})

test('custom and real plans are saved separately', () => {
  const real = fxPlan({ roster: ['kafka'] })
  savePlan(real)
  expect(loadCustomPlan(fx.period)).toBeNull()
  savePlan({ ...fxPlan({}), bans: fire })
  expect(loadPlan(fx.period).roster).toEqual(['kafka'])
  expect(loadCustomPlan(fx.period)).toMatchObject({ roster: [], bans: fire })
  expect(localStorage.getItem('iop.plan.v1.fx.custom')).not.toBeNull()
})

test('a real slot never loads as custom', () => {
  localStorage.setItem('iop.plan.v1.fx', JSON.stringify({ ...fxPlan({}), bans: fire }))
  expect(loadPlan(fx.period)).not.toHaveProperty('bans')
})

test('share links carry custom bans, even empty; other links have none', () => {
  for (const bans of [fire, none, { elements: [], paths: ['The Hunt'] } as Bans]) {
    expect(decodePlan(encodePlan({ ...fxPlan({ roster: ['kafka'] }), bans }, null), [fx.period])!.bans).toEqual(bans)
  }
  expect(decodePlan(encodePlan(fxPlan({}), null), [fx.period])).not.toHaveProperty('bans')
})
