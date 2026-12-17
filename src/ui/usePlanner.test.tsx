import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { periods } from '../data/periods'
import { catalog } from '../data/catalog'
import { ToastProvider } from './Toast'
import { usePlanner } from './usePlanner'

const wrapper = ({ children }: { children: ReactNode }) => <ToastProvider>{children}</ToastProvider>

test('own saved plan: temporary ids are swapped and the team member becomes owned (saved)', () => {
  localStorage.setItem('iop.owned.v1', JSON.stringify({ '1005': 0 }))
  localStorage.setItem('iop.plan.v1.p1', JSON.stringify({ v: 1, periodId: 'p1', difficulty: '4', roster: ['old-kafka'], friend: null, slots: {}, route: {}, notes: {} }))
  location.hash = ''
  const { result } = renderHook(() => usePlanner(periods, catalog, { 'old-kafka': '1005', 'old-ff': '1310' }), { wrapper })
  expect(result.current.plan.roster).toEqual(['1005'])
  expect(JSON.parse(localStorage.getItem('iop.plan.v1.p1')!).roster).toEqual(['1005'])
  expect(JSON.parse(localStorage.getItem('iop.owned.v1')!)).toEqual({ '1005': 0 })
})

test('a swapped character you did not own is added to your owned list', () => {
  localStorage.setItem('iop.owned.v1', JSON.stringify({}))
  localStorage.setItem('iop.plan.v1.p1', JSON.stringify({ v: 1, periodId: 'p1', difficulty: '4', roster: ['old-ff'], friend: null, slots: {}, route: {}, notes: {} }))
  location.hash = ''
  const { result } = renderHook(() => usePlanner(periods, catalog, { 'old-ff': '1310' }), { wrapper })
  expect(result.current.myOwned).toEqual({ '1310': null })
  expect(JSON.parse(localStorage.getItem('iop.owned.v1')!)).toEqual({ '1310': null })
  expect(result.current.problems.filter(p => p.kind === 'notOwned')).toEqual([])
})

test('preview characters count as owned without being stored', () => {
  localStorage.setItem('iop.owned.v1', JSON.stringify({}))
  location.hash = ''
  const { result } = renderHook(() => usePlanner(periods, catalog), { wrapper })
  expect(result.current.ownedIds.has('pre-ellen')).toBe(true)
  expect(result.current.ownedIds.has('pre-astra')).toBe(true)
  expect(result.current.myOwned).toEqual({})
})
