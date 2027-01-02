import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { periods } from '../data/periods'
import { catalog } from '../data/catalog'
import { CUSTOM_ID } from '../plan/bans'
import { emptyPlan } from '../plan/plan'
import { encodePlan } from '../plan/share'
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
  const withNew = new Map(catalog).set('pre-new', { ...catalog.get('1310')!, id: 'pre-new', name: 'Newcomer', preview: '9.9' })
  const { result } = renderHook(() => usePlanner(periods, withNew), { wrapper })
  expect(result.current.ownedIds.has('pre-new')).toBe(true)
  expect(result.current.myOwned).toEqual({})
})

test.each(['saved', 'link'])('a 4.8 preview plan (%s) loads with the real Ellen and Astra Yao', from => {
  localStorage.clear()
  const teams = [['pre-ellen', 'pre-astra', null, null]]
  const plan = { ...emptyPlan(periods[0]), roster: ['pre-ellen', 'pre-astra'], teams }
  if (from === 'saved') localStorage.setItem(`iop.plan.v1.${plan.periodId}`, JSON.stringify(plan))
  location.hash = from === 'link' ? '#plan=' + encodePlan(plan, null) : ''
  const { result } = renderHook(() => usePlanner(), { wrapper })
  expect(result.current.plan.roster.map(id => catalog.get(id)?.name)).toEqual(['Ellen', 'Astra Yao'])
})

describe('custom bans', () => {
  const p1 = periods.find(p => p.id === 'p1')!
  const REAL = 'iop.plan.v1.p1', CUSTOM = 'iop.plan.v1.p1.custom'
  const fire = { elements: ['Fire' as const], paths: [] }
  const raw = (roster: string[], bans?: object) => ({ v: 1, periodId: 'p1', difficulty: '4', roster, friend: null, slots: {}, route: {}, notes: {}, ...(bans ? { bans } : {}) })
  const put = (key: string, value: object) => localStorage.setItem(key, JSON.stringify(value))
  const start = (aliases = {}) => renderHook(() => usePlanner(periods, catalog, aliases), { wrapper }).result

  beforeEach(() => { put('iop.owned.v1', { '1005': 0, '1310': 2 }); put(REAL, raw(['1005', '1310'])) })

  test('first open copies the real plan and its bans, and saves nothing yet', () => {
    const r = start()
    expect(r.current.period.status).toBe('preview')
    act(() => r.current.setPeriodId(CUSTOM_ID))
    expect(r.current.plan.roster).toEqual(['1005', '1310'])
    expect(r.current.plan.bans).toEqual({ elements: ['Imaginary'], paths: ['The Hunt'] })
    expect(r.current.period).toMatchObject({ name: 'Custom', status: 'custom' })
    expect(r.current.basePeriod).toBe(p1)
    expect(localStorage.getItem(CUSTOM)).toBeNull()
  })

  test('an unedited copy follows later changes to the real plan', () => {
    const r = start()
    act(() => r.current.setPeriodId(CUSTOM_ID))
    act(() => r.current.setPeriodId('p1'))
    act(() => r.current.dispatch({ type: 'toggleRoster', charId: '1005' }))
    act(() => r.current.setPeriodId(CUSTOM_ID))
    expect(r.current.plan.roster).toEqual(['1310'])
  })

  test('edits stay in the custom plan; the real plan is untouched; both come back', () => {
    const before = localStorage.getItem(REAL)
    const r = start()
    act(() => r.current.setPeriodId(CUSTOM_ID))
    act(() => r.current.dispatch({ type: 'setBans', bans: fire }))
    expect(r.current.plan.roster).toEqual(['1005', '1310'])
    expect(r.current.problems).toContainEqual(expect.objectContaining({ kind: 'banned', charId: '1310', message: 'Fire is banned' }))
    act(() => r.current.dispatch({ type: 'toggleRoster', charId: '1005' }))
    expect(localStorage.getItem(REAL)).toBe(before)
    act(() => r.current.setPeriodId('p1'))
    expect(r.current.plan.roster).toEqual(['1005', '1310'])
    expect(r.current.period).toBe(p1)
    act(() => r.current.setPeriodId(CUSTOM_ID))
    expect(r.current.plan).toMatchObject({ roster: ['1310'], bans: fire })
  })

  test('copyFromBase brings in the real teams and keeps the custom bans and enemies', () => {
    put(CUSTOM, { ...raw([], fire), enemies: { 1: 'nikador' } })
    const r = start()
    act(() => r.current.setPeriodId(CUSTOM_ID))
    act(() => r.current.copyFromBase())
    expect(r.current.plan).toMatchObject({ roster: ['1005', '1310'], bans: fire })
    expect(JSON.parse(localStorage.getItem(CUSTOM)!)).toMatchObject({ roster: ['1005', '1310'], bans: fire, enemies: { 1: 'nikador' } })
  })

  test('saving a shared custom plan warns when it would replace enemies you set up, even without characters', () => {
    put(CUSTOM, { ...raw([], fire), enemies: { 1: 'nikador' } })
    location.hash = `#plan=${encodePlan({ ...emptyPlan(p1), bans: fire }, null)}`
    expect(start().current.saveReplaces).toBe(true)
  })
  test('the custom period follows the Trial, Fortune and Fairwind lists; the real one never does', () => {
    const r = start()
    act(() => r.current.setPeriodId(CUSTOM_ID))
    act(() => r.current.dispatch({ type: 'setSpecials', kind: 'trials', ids: ['1005'] }))
    expect(r.current.period).toMatchObject({ trials: ['1005'], fortune: p1.fortune, fairwind: p1.fairwind })
    expect(r.current.plan.ownTrials).toEqual(['1005'])
    act(() => r.current.setPeriodId('p1'))
    expect(r.current.period).toBe(p1)
    act(() => r.current.setPeriodId(CUSTOM_ID))
    expect(r.current.period.trials).toEqual(['1005'])
  })

  test('copyFromBase keeps the lists, and your own characters stay your own copies', () => {
    put(CUSTOM, { ...raw([], fire), specials: { trials: ['1005'], fairwind: [] } })
    const r = start()
    act(() => r.current.setPeriodId(CUSTOM_ID))
    act(() => r.current.copyFromBase())
    const want = { roster: ['1005', '1310'], specials: { trials: ['1005'], fairwind: [] }, ownTrials: ['1005'] }
    expect(r.current.plan).toMatchObject(want)
    expect(JSON.parse(localStorage.getItem(CUSTOM)!)).toMatchObject(want)
  })

  test('saving a shared custom plan warns when it would replace lists you set up', () => {
    put(CUSTOM, { ...raw([], fire), specials: { fortune: [] } })
    location.hash = `#plan=${encodePlan({ ...emptyPlan(p1), bans: fire }, null)}`
    expect(start().current.saveReplaces).toBe(true)
  })

  test('a shared custom link opens in Custom and saves only to the custom plan', () => {
    const before = localStorage.getItem(REAL)
    location.hash = `#plan=${encodePlan({ ...emptyPlan(p1), bans: fire }, null)}`
    const r = start()
    expect(r.current.viewing).toBe('shared')
    expect(r.current.period).toMatchObject({ status: 'custom', bannedElements: ['Fire'] })
    expect(r.current.saveReplaces).toBe(false) // the real plan has a roster, the custom one doesn't
    act(() => r.current.saveShared())
    expect(r.current.viewing).toBe('own')
    expect(r.current.plan.bans).toEqual(fire)
    expect(localStorage.getItem(REAL)).toBe(before)
    expect(localStorage.getItem(CUSTOM)).not.toBeNull()
  })

  test('leaving a shared custom link goes back to the real plan', () => {
    put(CUSTOM, raw(['1005'], fire))
    location.hash = `#plan=${encodePlan({ ...emptyPlan(p1), bans: fire }, null)}`
    const r = start()
    expect(r.current.saveReplaces).toBe(true)
    act(() => r.current.leaveShared())
    expect(r.current.period).toBe(p1)
    expect(r.current.plan.roster).toEqual(['1005', '1310'])
  })

  test('preview ids are swapped in the custom plan too', () => {
    put(CUSTOM, raw(['old-kafka'], fire))
    const r = start({ 'old-kafka': '1005' })
    act(() => r.current.setPeriodId(CUSTOM_ID))
    expect(r.current.plan.roster).toEqual(['1005'])
    expect(JSON.parse(localStorage.getItem(CUSTOM)!).roster).toEqual(['1005'])
  })
})

describe('a preview Trailblazer becomes the one you play', () => {
  const aliases = { 'pre-tb': { male: '8009', female: '8010' } }
  const saved = (roster: string[]) => JSON.stringify({ v: 1, periodId: 'p1', difficulty: '4', roster, friend: null, slots: {}, route: {}, notes: {} })
  const start = () => renderHook(() => usePlanner(periods, catalog, aliases), { wrapper }).result
  beforeEach(() => { localStorage.clear(); location.hash = '' })

  test.each([['female', '8002', '8010'], ['male', '8001', '8009'], ['none owned', '1310', '8009']])('%s', (_, mine, real) => {
    localStorage.setItem('iop.owned.v1', JSON.stringify({ [mine]: 2 }))
    localStorage.setItem('iop.plan.v1.p1', saved(['pre-tb']))
    localStorage.setItem('iop.cones.v1', JSON.stringify({ 'pre-tb': { id: '23000', s: 1 } }))
    const r = start()
    expect(r.current.plan.roster).toEqual([real])
    expect(r.current.myOwned).toEqual({ [mine]: 2, [real]: null })
    expect(Object.keys(r.current.myCones)).toEqual([real])
  })

  test('a shared link follows the sharer, not you', () => {
    localStorage.setItem('iop.owned.v1', JSON.stringify({ '8001': 0 }))
    const plan = { ...emptyPlan(periods[0]), roster: ['pre-tb'], teams: [['pre-tb', null, null, null]] }
    location.hash = '#plan=' + encodePlan(plan, { '8002': 0 })
    expect(start().current.plan.roster).toEqual(['8010'])
  })

  test('an old link without their characters follows yours', () => {
    localStorage.setItem('iop.owned.v1', JSON.stringify({ '8002': 0 }))
    const plan = { ...emptyPlan(periods[0]), roster: ['pre-tb'], teams: [['pre-tb', null, null, null]] }
    location.hash = '#plan=' + encodePlan(plan, null)
    expect(start().current.plan.roster).toEqual(['8010'])
  })
})

describe('the site open in two tabs', () => {
  const start = () => renderHook(() => usePlanner(periods, catalog), { wrapper }).result
  const KEY = 'iop.plan.v1.p1'
  /** What the browser does here when another tab saves: the value is already stored, then this tab hears about it. */
  const otherTabSaves = (key: string, value: unknown) => act(() => {
    localStorage.setItem(key, JSON.stringify(value))
    window.dispatchEvent(new StorageEvent('storage', { key }))
  })
  const note = (stageId: string, text: string) => ({ type: 'setNote', stageId, text }) as const
  beforeEach(() => { localStorage.clear(); location.hash = '' })

  test('a change here keeps what the other tab saved', () => {
    const r = start()
    otherTabSaves(KEY, { ...r.current.plan, notes: { '1': 'from tab 2' } })
    expect(r.current.plan.notes).toEqual({ '1': 'from tab 2' })
    act(() => r.current.dispatch(note('2', 'from tab 1')))
    expect(JSON.parse(localStorage.getItem(KEY)!).notes).toEqual({ '1': 'from tab 2', '2': 'from tab 1' })
  })

  test('characters and light cones follow too', () => {
    const r = start()
    otherTabSaves('iop.owned.v1', { '1310': 2 })
    otherTabSaves('iop.cones.v1', { '1310': { id: '23025', s: 1 } })
    expect(r.current.myOwned).toEqual({ '1310': 2 })
    expect(r.current.myCones).toEqual({ '1310': { id: '23025', s: 1 } })
  })

  test('Custom here: its own plan stays when the other tab changes the real one', () => {
    const r = start()
    act(() => r.current.setPeriodId(CUSTOM_ID))
    act(() => r.current.dispatch(note('1', 'custom')))
    otherTabSaves(KEY, { ...emptyPlan(periods[0]), notes: { '1': 'real' } })
    expect(r.current.plan.notes).toEqual({ '1': 'custom' })
    expect(r.current.plan.bans).toBeDefined()
  })

  test('Custom not changed yet: still follows the real plan', () => {
    const r = start()
    act(() => r.current.setPeriodId(CUSTOM_ID))
    otherTabSaves(KEY, { ...emptyPlan(periods[0]), notes: { '1': 'real' } })
    expect(r.current.plan.notes).toEqual({ '1': 'real' })
    expect(r.current.plan.bans).toBeDefined()
  })

  test('a shared link you are viewing stays on screen, and your own plan updates behind it', () => {
    location.hash = '#plan=' + encodePlan({ ...emptyPlan(periods[0]), notes: { '1': 'theirs' } }, null)
    const r = start()
    otherTabSaves(KEY, { ...emptyPlan(periods[0]), notes: { '1': 'mine' } })
    expect(r.current.plan.notes).toEqual({ '1': 'theirs' })
    act(() => r.current.leaveShared())
    expect(r.current.plan.notes).toEqual({ '1': 'mine' })
  })

  test('hearing about a save never saves again, so two tabs cannot go back and forth', () => {
    start()
    const save = vi.spyOn(Storage.prototype, 'setItem')
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: KEY })) })
    expect(save).not.toHaveBeenCalled()
    save.mockRestore()
  })
})

describe('extras show by default', () => {
  const p1 = periods.find(p => p.id === 'p1')!
  const KEY = 'iop.plan.v1.p1'
  const wrapper = ({ children }: { children: ReactNode }) => <ToastProvider>{children}</ToastProvider>
  const open = () => renderHook(() => usePlanner(), { wrapper })
  const boxes = (r: ReturnType<typeof open>) => r.result.current.plan.teams.length
  beforeEach(() => { localStorage.clear(); history.replaceState(null, '', '/') })

  test('on a new plan, and on a plan saved without them; nobody in it moves', () => {
    const fresh = open()
    expect(boxes(fresh)).toBe(8)
    fresh.unmount()
    const saved = emptyPlan(p1)
    saved.teams[0][0] = '1005'
    localStorage.setItem(KEY, JSON.stringify({ ...saved, roster: ['1005'] }))
    const old = open()
    expect(boxes(old)).toBe(8)
    expect(old.result.current.plan.teams.slice(0, 6)).toEqual(saved.teams)
    act(() => old.result.current.setPeriodId(CUSTOM_ID))
    expect(boxes(old)).toBe(8)
  })

  test('removing them is remembered, adding them again too', () => {
    const first = open()
    act(() => first.result.current.dispatch({ type: 'setExtras', on: false }))
    first.unmount()
    const second = open()
    expect(boxes(second)).toBe(6)
    act(() => second.result.current.dispatch({ type: 'setExtras', on: true }))
    second.unmount()
    expect(boxes(open())).toBe(8)
  })

  test('a shared plan opens as it was sent, and changing it there does not touch your own choice', () => {
    location.hash = `#plan=${encodePlan(emptyPlan(p1), null)}`
    const r = open()
    expect(boxes(r)).toBe(6)
    act(() => r.result.current.dispatch({ type: 'setExtras', on: true }))
    act(() => r.result.current.dispatch({ type: 'setExtras', on: false }))
    act(() => r.result.current.leaveShared())
    expect(boxes(r)).toBe(8)
    r.unmount()
    expect(boxes(open())).toBe(8)
  })
})
