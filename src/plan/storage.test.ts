import { fx } from '../test/fixtures'
import { emptyPlan } from './plan'
import { loadOwned, loadPlan, ownedSet, saveOwned, savePlan } from './storage'

test('first visit owned is null', () => {
  expect(loadOwned()).toBeNull()
})
test('round trip owned', () => {
  saveOwned({ '1310': 2, kafka: null })
  expect(loadOwned()).toEqual({ '1310': 2, kafka: null })
  expect(ownedSet({ '1310': 2, kafka: null })).toEqual(new Set(['1310', 'kafka']))
})
test('corrupt owned returns null', () => {
  localStorage.setItem('iop.owned.v1', '[1,2')
  expect(loadOwned()).toBeNull()
})
test('corrupt storage', () => {
  localStorage.setItem('iop.plan.v1.fx', '{not json')
  expect(loadPlan(fx.period)).toEqual(emptyPlan(fx.period))
})
test('wrong version falls back', () => {
  localStorage.setItem('iop.plan.v1.fx', JSON.stringify({ ...emptyPlan(fx.period), v: 9 }))
  expect(loadPlan(fx.period)).toEqual(emptyPlan(fx.period))
})
test('round trip plan', () => {
  const p = { ...emptyPlan(fx.period), roster: ['kafka'], notes: { '1': 'hi' } }
  savePlan(p)
  expect(loadPlan(fx.period)).toEqual(p)
})
test('stale stage ids dropped, new stages filled', () => {
  const p = emptyPlan(fx.period) as { slots: Record<string, (string | null)[]> }
  const stored = { ...p, slots: { ...p.slots, '13': ['kafka', null, null, null] } }
  delete stored.slots['12']
  localStorage.setItem('iop.plan.v1.fx', JSON.stringify(stored))
  const loaded = loadPlan(fx.period)
  expect(loaded.slots['13']).toBeUndefined()
  expect(loaded.slots['12']).toEqual([null, null, null, null])
})
