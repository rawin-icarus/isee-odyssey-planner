import LZString from 'lz-string'
import { fx, fxIds, withSlots, fxPlan } from '../test/fixtures'
import { decodePlan, encodePlan, readShareHash, shareUrl } from './share'

const periods = [fx.period]
const ids = fxIds(24)
const full = (() => {
  const fill: Record<string, string[]> = {}
  const stages = ['1', '2', '3', '4', '5', '6', '7A', '7B', '8', '9', '10', '11', '12']
  stages.forEach((s, i) => { fill[s] = [0, 1, 2, 3].map(k => ids[(i * 4 + k) % 24]) })
  const p = withSlots(fxPlan({ roster: ids.slice(0, 23), friend: 'kafka', route: { '7': '7B' } }), fill)
  return { ...p, notes: Object.fromEntries(stages.map(s => [s, `note for ${s} — needs E1`])) }
})()

test('round trip', () => {
  expect(decodePlan(encodePlan(full), periods)).toEqual(full)
})
test('notes trimmed on encode', () => {
  const p = { ...full, notes: { '1': 'x'.repeat(80) } }
  expect(decodePlan(encodePlan(p), periods)!.notes['1']).toHaveLength(60)
})
test('garbage hash', () => {
  expect(decodePlan('%%%', periods)).toBeNull()
  expect(decodePlan(encodePlan(full).slice(0, 40), periods)).toBeNull()
  expect(decodePlan('', periods)).toBeNull()
})
test('wrong version', () => {
  const bad = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 2, p: 'fx', d: '4', r: [], f: null, s: {}, rt: {}, n: {} }))
  expect(decodePlan(bad, periods)).toBeNull()
})
test('unknown period', () => {
  expect(decodePlan(encodePlan({ ...full, periodId: 'p99' }), periods)).toBeNull()
})
test('full plan link stays short', () => {
  expect(shareUrl(full, 'https://x.pages.dev/').length).toBeLessThan(2000)
})
test('owned set never included', () => {
  const raw = LZString.decompressFromEncodedURIComponent(encodePlan(full))
  expect(Object.keys(JSON.parse(raw))).toEqual(['v', 'p', 'd', 'r', 'f', 's', 'rt', 'n'])
})
test('readShareHash', () => {
  expect(readShareHash('#plan=' + encodePlan(full), periods)).toEqual({ status: 'ok', plan: full })
  expect(readShareHash('#plan=zzz', periods)).toEqual({ status: 'broken' })
  expect(readShareHash('', periods)).toEqual({ status: 'none' })
  expect(readShareHash('#other', periods)).toEqual({ status: 'none' })
})

test('readShareHash reports an unknown period', () => {
  expect(readShareHash('#plan=' + encodePlan({ ...full, periodId: 'p99' }), periods)).toEqual({ status: 'unknownPeriod' })
})
test('friend Eidolon survives a share link, and old links without it still load', () => {
  const p = { ...fxPlan({ friend: 'kafka' }), friendE: 6 }
  expect(decodePlan(encodePlan(p), periods)?.friendE).toBe(6)
  expect(decodePlan(encodePlan(fxPlan({ friend: 'kafka' })), periods)?.friendE ?? null).toBeNull()
})

describe('currentPlanLink', () => {
  it('always points at the site root, whatever page the visitor is on', async () => {
    const { currentPlanLink, encodePlan } = await import('./share')
    history.replaceState(null, '', '/some/page?x=1')
    const plan = { periodId: 'p1', difficulty: '4', roster: ['1'], friend: null, friendE: null, slots: {}, route: {}, notes: {} } as never
    expect(currentPlanLink(plan)).toBe(`${location.origin}/#plan=${encodePlan(plan)}`)
  })
})
