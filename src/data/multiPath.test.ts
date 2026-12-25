import { allCharacters } from './catalog'
import { countCharacters, isOtherPath, multiPathName, ownedPaths, pathsOf, tbIsMale, withAllPaths } from './multiPath'
import type { Catalog, Character } from './types'

// The real characters up to today's last Trailblazer, so a new path doesn't change the answers, plus a made-up upcoming one.
const upcoming: Character = { id: 'pre-tb', name: 'Trailblazer (Upcoming)', rarity: 5, element: 'Wind', path: 'Finality', icon: '', preview: '9.9' }
const catalog: Catalog = new Map([...allCharacters.filter(c => Number(c.id) <= 8010), upcoming].map(c => [c.id, c]))

const FEMALE = ['8002', '8004', '8006', '8008', '8010']
const MALE = ['8001', '8003', '8005', '8007', '8009']
const pathIds = (id: string) => pathsOf(catalog, catalog.get(id)!).map(c => c.id)
const mine = (name: string, ...ids: string[]) => ownedPaths(new Set(ids), catalog, name).map(c => c.id)

test('Trailblazer (an upcoming one too) and March 7th have several paths', () => {
  expect(['8001', 'pre-tb', '1001', '1224', '1310'].map(id => multiPathName(catalog.get(id))))
    .toEqual(['Trailblazer', 'Trailblazer', 'March 7th', 'March 7th', null])
  expect(multiPathName(undefined)).toBeNull()
})

test('only the two Trailblazer genders share a name: a new character with several paths belongs in MULTI_PATH', () => {
  const names = allCharacters.filter(c => multiPathName(c) !== 'Trailblazer').map(c => c.name)
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
})

test('the paths a card can switch to: one gender, without the upcoming one', () => {
  expect(pathIds('8006')).toEqual(FEMALE)
  expect(pathIds('8001')).toEqual(MALE)
  expect(pathIds('1224')).toEqual(['1001', '1224'])
  expect(pathIds('1310')).toEqual([])
})

test('owning one path gives every released path', () => {
  expect([...withAllPaths(new Set(['8006', '1310']), catalog)].sort()).toEqual(['1310', ...FEMALE])
  expect([...withAllPaths(new Set(['1224']), catalog)]).toEqual(['1224', '1001'])
  expect([...withAllPaths(new Set(['1310']), catalog)]).toEqual(['1310'])
})

test('owning both genders: the lowest owned id decides', () => {
  expect(tbIsMale(new Set(['8007', '8002']), catalog)).toBe(false)
  expect(tbIsMale(new Set(['8009', '8004', '8003']), catalog)).toBe(true)
  expect(tbIsMale(new Set(['1310']), catalog)).toBeNull()
  expect(mine('Trailblazer', '8007', '8002')).toEqual(FEMALE)
  expect(mine('March 7th', '8002')).toEqual([])
})

test('a path missing from a file counts as another path of a character that is in it', () => {
  const file = { '1001': 6, '8002': 0 }
  expect(['1224', '8008', '1001', '8007', '1310'].map(id => isOtherPath(id, file, catalog))).toEqual([true, true, false, false, false])
})

test('counting characters, not paths', () => {
  expect(countCharacters(['1001', '1224', '8002', '8008', '1310', 'gone'], catalog)).toBe(4)
})
