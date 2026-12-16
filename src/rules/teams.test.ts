import { fx, fxIds } from '../test/fixtures'
import { firstEmpty, packTeams, rosterFromTeams, teamOf, teamShape } from './teams'

const shape = { count: 6, size: 4 }
const empty = () => [null, null, null, null] as (string | null)[]

test('teamShape of D4 is 6 × 4', () => expect(teamShape(fx.period.difficulties['4'])).toEqual(shape))
test('packTeams fills in order, 4 per box', () => {
  const t = packTeams(fxIds(6), shape)
  expect(t).toHaveLength(6)
  expect(t[0]).toEqual(['c01', 'c02', 'c03', 'c04'])
  expect(t[1]).toEqual(['c05', 'c06', null, null])
})
test('packTeams never drops: 25 ids make a 7th box', () => {
  const t = packTeams(fxIds(25), shape)
  expect(t).toHaveLength(7)
  expect(t[6]).toEqual(['c25', null, null, null])
})
test('packTeams skips duplicates and blanks, fills gaps of start', () => {
  const start = [['a', null, 'b', null], ...Array.from({ length: 5 }, empty)]
  expect(packTeams(['b', '', 'c'], shape, start)[0]).toEqual(['a', 'c', 'b', null])
})
test('packTeams does not change the start array', () => {
  const start = [empty(), ...Array.from({ length: 5 }, empty)]
  packTeams(['a'], shape, start)
  expect(start[0][0]).toBeNull()
})
test('rosterFromTeams excludes the friend', () =>
  expect(rosterFromTeams([['a', 'f', null, 'b']], 'f')).toEqual(['a', 'b']))
test('firstEmpty in a given team or the first with room', () => {
  const t = packTeams(fxIds(5), shape)
  expect(firstEmpty(t)).toEqual({ team: 1, spot: 1 })
  expect(firstEmpty(t, 0)).toBeNull()
  expect(teamOf(t, 'c05')).toEqual({ team: 1, spot: 0 })
  expect(teamOf(t, 'nobody')).toBeNull()
})
