import type { Character } from '../data/types'
import { fx, fxIds, fxPlan } from '../test/fixtures'
import { benchOf } from './bench'

const ids = (cs: Character[]) => cs.map(c => c.id)

test('bench = owned characters that are in no team', () => {
  const plan = fxPlan({ roster: fxIds(2) })
  expect(ids(benchOf(plan, fx.period, fx.catalog, new Set(fxIds(4))))).toEqual(['c03', 'c04'])
})

test('banned element or path is left out, Fairwind and trials stay', () => {
  // danheng: Imaginary (banned) · topaz: The Hunt (banned) · sw999: Imaginary but Fairwind · robin: trial · kafka: allowed
  const owned = new Set(['danheng', 'topaz', 'sw999', 'robin', 'kafka'])
  expect(ids(benchOf(fxPlan(), fx.period, fx.catalog, owned)).sort()).toEqual(['kafka', 'robin', 'sw999'])
})

test('sorted 5★ first, then by name; unknown and preview characters are skipped', () => {
  const catalog = new Map(fx.catalog)
  catalog.set('pre', { id: 'pre', name: 'Aaa', rarity: 5, element: 'Fire', path: 'Harmony', icon: '', preview: '5.0' })
  const owned = new Set(['c01', 'kafka', 'ff', 'pre', 'gone'])
  expect(ids(benchOf(fxPlan(), fx.period, catalog, owned))).toEqual(['ff', 'kafka', 'c01'])
})
