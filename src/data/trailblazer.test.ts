import { catalog } from './catalog'
import { isTrailblazer, releasedPaths, tbIsMale, withTrailblazers } from './trailblazer'

const ids = (s: Set<string>) => [...s].filter(id => isTrailblazer(catalog.get(id))).sort()

test('every Trailblazer card is a Trailblazer, including the upcoming Finality one', () => {
  expect(isTrailblazer(catalog.get('8001'))).toBe(true)
  expect(isTrailblazer(catalog.get('pre-tb-finality'))).toBe(true)
  expect(isTrailblazer(catalog.get('1310'))).toBe(false)
  expect(isTrailblazer(undefined)).toBe(false)
})

test('released paths of one gender, without the upcoming Finality', () => {
  expect(releasedPaths(catalog, false).map(c => c.id)).toEqual(['8002', '8004', '8006', '8008', '8010'])
  expect(releasedPaths(catalog, true).map(c => c.id)).toEqual(['8001', '8003', '8005', '8007', '8009'])
})

test('owning one path gives every released path of that gender', () => {
  expect(ids(withTrailblazers(new Set(['8006', '1310']), catalog))).toEqual(['8002', '8004', '8006', '8008', '8010'])
})

test('owning both genders: the lowest owned id decides', () => {
  expect(tbIsMale(new Set(['8007', '8002']), catalog)).toBe(false)
  expect(tbIsMale(new Set(['8009', '8004', '8003']), catalog)).toBe(true)
})

test('no Trailblazer owned: nothing added', () => {
  expect(tbIsMale(new Set(['1310']), catalog)).toBeNull()
  expect([...withTrailblazers(new Set(['1310']), catalog)]).toEqual(['1310'])
})
