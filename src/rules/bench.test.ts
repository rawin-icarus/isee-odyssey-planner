import { catalog as real } from '../data/catalog'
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

test('a character with several paths is on the bench once, and not at all when already in a team', () => {
  // The fixture period bans Imaginary, which is The Hunt for March 7th (1224).
  const owned = new Set(['1224', '8008', '1001', '8002', '8004'])
  expect(ids(benchOf(fxPlan(), fx.period, real, owned))).toEqual(['8008', '1001'])
  const teams = [['8002', '1001', null, null], ...Array.from({ length: 5 }, () => [null, null, null, null])]
  expect(ids(benchOf(fxPlan({ teams, roster: ['8002', '1001'] }), fx.period, real, owned))).toEqual([])
})
