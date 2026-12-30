import { catalog } from './catalog'
import { byNumber, gameDay, periods, pickDefaultPeriod } from './periods'
import { ELEMENTS, type Period } from './types'

const p1 = () => periods.find(p => p.id === 'p1')!

test('every character id in p1 exists in the catalog', () => {
  const p = p1()
  for (const id of [...p.trials, ...p.fortune, ...p.fairwind]) expect(catalog.has(id), id).toBe(true)
})

test('p1 D4 layout: 13 stages, 12 played on either route, 4 slots each', () => {
  const d = p1().difficulties['4']
  expect(d.roster).toBe(24)
  expect(d.maxUses).toBe(2)
  expect(d.stages).toHaveLength(13)
  expect(d.stages.filter(s => !s.routeGroup)).toHaveLength(11)
  expect(d.stages.filter(s => s.routeGroup === '7').map(s => s.id)).toEqual(['7A', '7B'])
  expect(d.stages.every(s => s.slots === 4)).toBe(true)
  expect(d.stages.filter(s => s.type === 'boss').map(s => s.id)).toEqual(['10', '11', '12'])
})

test('p1 bans and enemies match the announcement', () => {
  const p = p1()
  expect(p.bannedElements).toEqual(['Imaginary'])
  expect(p.bannedPaths).toEqual(['The Hunt'])
  expect(p.trials.map(id => catalog.get(id)!.name)).toEqual(['Phainon', 'Saber', 'Lingsha', 'Robin'])
  const enemy = (id: string) => p.difficulties['4'].stages.find(s => s.id === id)!.enemy?.name
  expect(enemy('3')).toBe('Argenti')
  expect(enemy('7B')).toBe('Yabuli')
  expect(enemy('12')).toBe('Dark SAM')
  expect(enemy('1')).toBeUndefined()
})

test('every p1 enemy has weaknesses and resistances that cover all 7 elements once', () => {
  for (const { enemy } of p1().difficulties['4'].stages) {
    if (!enemy) continue
    expect([...enemy.weaknesses!, ...Object.keys(enemy.resistances!)].sort(), enemy.name).toEqual([...ELEMENTS].sort())
  }
})

const dated = (id: string, start: string, end: string): Period => ({ ...p1(), id, start, end })
const a = () => dated('a', '2027-02-01', '2027-03-15')
const b = () => dated('b', '2027-03-16', '2027-04-30')

test('a period starts at 03:00 on the player\'s clock, not at midnight or in UTC', () => {
  expect(gameDay(new Date(2027, 1, 8, 2, 59))).toBe('2027-02-07')
  expect(gameDay(new Date(2027, 1, 8, 3, 0))).toBe('2027-02-08')
  expect(gameDay(new Date(2027, 1, 8, 23, 59))).toBe('2027-02-08')
})
test('picks the period covering today', () => {
  expect(pickDefaultPeriod([a(), b()], '2027-03-20').id).toBe('b')
})
test('picks the next upcoming when none covers today', () => {
  expect(pickDefaultPeriod([b(), a()], '2027-01-01').id).toBe('a')
})
test('falls back to the undated preview', () => {
  expect(pickDefaultPeriod([p1(), a()], '2028-01-01').id).toBe('p1')
})
test('falls back to the last period', () => {
  expect(pickDefaultPeriod([a(), b()], '2028-01-01').id).toBe('b')
})
test('a period without an end date is current from its start until a newer one starts', () => {
  const open = { ...b(), end: null }
  expect(pickDefaultPeriod([a(), open], '2027-03-10').id).toBe('a')
  expect(pickDefaultPeriod([p1(), open], '2027-03-16').id).toBe('b')
  expect(pickDefaultPeriod([p1(), open], '2028-01-01').id).toBe('b')
  const c = dated('c', '2027-05-01', '2027-06-15')
  expect(pickDefaultPeriod([open, c], '2027-05-01').id).toBe('c')
  expect(pickDefaultPeriod([open, c], '2027-07-01').id).toBe('c')
})
test('p10 comes after p9, not after p1', () => {
  const file = (id: string) => `./periods/${id}.json`
  expect(['p10', 'p2', 'p1', 'p9'].map(file).sort(byNumber)).toEqual(['p1', 'p2', 'p9', 'p10'].map(file))
})
