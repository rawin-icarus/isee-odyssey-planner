import { fx, fxPlan, withSlots } from '../test/fixtures'
import { emptyPlan, planReducer, type Plan, type PlanAction } from './plan'

const owned = new Set(['kafka', 'ff', 'danheng'])
const reduce = (p: Plan, a: PlanAction) => planReducer({ period: fx.period, catalog: fx.catalog, owned })(p, a)

test('emptyPlan has null slots and default route', () => {
  const p = emptyPlan(fx.period)
  expect(p).toMatchObject({ v: 1, periodId: 'fx', difficulty: '4', roster: [], friend: null, route: { '7': '7A' }, notes: {} })
  expect(Object.keys(p.slots)).toHaveLength(13)
  expect(p.slots['12']).toEqual([null, null, null, null])
})
test('toggleRoster adds and removes', () => {
  const added = reduce(fxPlan(), { type: 'toggleRoster', charId: 'kafka' })
  expect(added.roster).toEqual(['kafka'])
  expect(reduce(added, { type: 'toggleRoster', charId: 'kafka' }).roster).toEqual([])
})
test('invalid roster add returns same plan', () => {
  const p = fxPlan()
  expect(reduce(p, { type: 'toggleRoster', charId: 'danheng' })).toBe(p)
})
test('place then move clears source', () => {
  let p = reduce(fxPlan({ roster: ['kafka'] }), { type: 'place', stageId: '1', slot: 0, charId: 'kafka' })
  p = reduce(p, { type: 'place', stageId: '3', slot: 2, charId: 'kafka', from: { stageId: '1', slot: 0 } })
  expect(p.slots['1'][0]).toBeNull()
  expect(p.slots['3'][2]).toBe('kafka')
})
test('move onto a filled slot swaps', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka'], '2': ['ff'] })
  const r = reduce(p, { type: 'place', stageId: '2', slot: 0, charId: 'kafka', from: { stageId: '1', slot: 0 } })
  expect(r.slots['1'][0]).toBe('ff')
  expect(r.slots['2'][0]).toBe('kafka')
})
test('invalid place returns same plan', () => {
  const p = withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] })
  expect(reduce(p, { type: 'place', stageId: '1', slot: 1, charId: 'kafka' })).toBe(p)
})
test('removing from the roster also takes the character out of every stage', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka', 'ff'], '2': [null, 'kafka'] })
  const r = reduce(p, { type: 'toggleRoster', charId: 'kafka' })
  expect(r.roster).not.toContain('kafka')
  expect(r.slots['1']).toEqual([null, 'ff', null, null])
  expect(r.slots['2'][1]).toBeNull()
})
test('changing or clearing the friend takes the old friend out of every stage', () => {
  const p = withSlots(fxPlan({ friend: 'kafka' }), { '1': ['kafka'] })
  const r = reduce(p, { type: 'setFriend', charId: 'ff' })
  expect(r.friend).toBe('ff')
  expect(r.slots['1'][0]).toBeNull()
  const p2 = withSlots(fxPlan({ friend: 'kafka' }), { '3': [null, 'kafka'] })
  expect(reduce(p2, { type: 'setFriend', charId: null }).slots['3'][1]).toBeNull()
})
test('banned friend rejected', () => {
  const p = fxPlan()
  expect(reduce(p, { type: 'setFriend', charId: 'topaz' })).toBe(p)
})
test('clear, route and note', () => {
  let p = withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] })
  p = reduce(p, { type: 'clear', stageId: '1', slot: 0 })
  expect(p.slots['1'][0]).toBeNull()
  expect(reduce(p, { type: 'setRoute', group: '7', stageId: '7B' }).route['7']).toBe('7B')
  expect(reduce(p, { type: 'setNote', stageId: '1', text: 'x'.repeat(80) }).notes['1']).toHaveLength(60)
})
test('replace swaps the whole plan', () => {
  const other = fxPlan({ roster: ['ff'] })
  expect(reduce(fxPlan(), { type: 'replace', plan: other })).toBe(other)
})
test('clearStages empties every slot but keeps roster, route and notes', () => {
  let p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka', 'ff'], '7B': ['kafka'] })
  p = { ...p, notes: { '1': 'hi' }, route: { '7': '7B' } }
  const r = reduce(p, { type: 'clearStages' })
  expect(Object.values(r.slots).flat().every(x => x === null)).toBe(true)
  expect(r.slots['1']).toHaveLength(4)
  expect(r.roster).toEqual(['kafka', 'ff'])
  expect(r.notes).toEqual({ '1': 'hi' })
  expect(r.route).toEqual({ '7': '7B' })
})
test('copyTeam action copies a team, and returns the same plan when refused', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka', 'ff'] })
  expect(reduce(p, { type: 'copyTeam', from: '1', to: '2' }).slots['2']).toEqual(['kafka', 'ff', null, null])
  const full = withSlots(p, { '2': ['kafka'] })
  expect(reduce(full, { type: 'copyTeam', from: '1', to: '3' })).toBe(full)
})
test('friend Eidolon is set, and reset when the friend changes', () => {
  let p = reduce(fxPlan(), { type: 'setFriend', charId: 'kafka' })
  p = reduce(p, { type: 'setFriendEidolon', eidolon: 2 })
  expect(p.friendE).toBe(2)
  expect(reduce(p, { type: 'setFriend', charId: 'ff' }).friendE).toBeNull()
  expect(reduce(p, { type: 'setFriendEidolon', eidolon: 9 })).toBe(p)
})
