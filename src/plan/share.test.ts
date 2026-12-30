import LZString from 'lz-string'
import { fx, fxIds, fxPlan, withStages } from '../test/fixtures'
import { decodePlan, decodeShare, encodePlan, readShareHash, shareUrl } from './share'

const periods = [fx.period]
const ids = fxIds(24)
const full = (() => {
  const stages = ['1', '2', '3', '4', '5', '6', '7A', '7B', '8', '9', '10', '11', '12']
  const p = withStages(fxPlan({ roster: ids.slice(0, 23), friend: 'kafka', route: { '7': '7B' }, teamNames: ['Boss DPS', '', 'Wave clear'], teamNotes: ['Ult Ruan Mei first', '', 'needs E1'] }),
    Object.fromEntries(stages.map((s, i) => [s, i % 6])))
  return { ...p, notes: Object.fromEntries(stages.map(s => [s, `note for ${s} — needs E1`])) }
})()

test('round trip', () => {
  expect(decodePlan(encodePlan(full, null), periods)).toEqual(full)
})
test('a too long note is cut when the link opens', () => {
  const p = { ...full, notes: { '1': 'x'.repeat(80) } }
  expect(decodePlan(encodePlan(p, null), periods)!.notes['1']).toHaveLength(60)
})
test('a too long team note is cut when the link opens; old links without them still open', () => {
  const max = 'Ult Ruan Mei first, then '.repeat(8)
  expect(max).toHaveLength(200)
  expect(decodePlan(encodePlan({ ...full, teamNotes: Array(6).fill(max) }, null), periods)!.teamNotes!.slice(0, 2)).toEqual([max, max])
  const p = { ...full, teamNotes: ['x'.repeat(230)] }
  expect(decodePlan(encodePlan(p, null), periods)!.teamNotes![0]).toHaveLength(200)
  const { teamNotes: _t, ...old } = full
  expect(decodePlan(encodePlan(old, null), periods)!.teamNotes).toBeUndefined()
})
test('garbage hash', () => {
  expect(decodePlan('%%%', periods)).toBeNull()
  expect(decodePlan(encodePlan(full, null).slice(0, 40), periods)).toBeNull()
  expect(decodePlan('', periods)).toBeNull()
})
test('wrong version', () => {
  const bad = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 4, p: 'fx', d: '4', r: [], f: null, s: {}, rt: {}, n: {} }))
  expect(decodePlan(bad, periods)).toBeNull()
})
test('unknown period', () => {
  expect(decodePlan(encodePlan({ ...full, periodId: 'p99' }, null), periods)).toBeNull()
})
test('full plan link stays short', () => {
  expect(shareUrl(full, Object.fromEntries(Array.from({ length: 100 }, (_, i) => [String(1000 + i), i % 7])), 'https://x.pages.dev/').length).toBeLessThan(2500)
})
test('the box travels in o', () => {
  const raw = LZString.decompressFromEncodedURIComponent(encodePlan(full, { a: 0 }))
  expect(Object.keys(JSON.parse(raw))).toEqual(['v', 'p', 'd', 'r', 'f', 'st', 'tn', 'tno', 'rt', 'n', 'o'])
})
test('box round trip', () => {
  expect(decodeShare(encodePlan(full, { a: 0, b: 6, c: null, d: 6 }), periods)?.owned).toEqual({ a: 0, b: 6, c: null, d: 6 })
})
test('no box: v3 link without o, decodes to null', () => {
  const raw = JSON.parse(LZString.decompressFromEncodedURIComponent(encodePlan(full, null)))
  expect(raw.v).toBe(3)
  expect('o' in raw).toBe(false)
  expect(decodeShare(encodePlan(full, null), periods)?.owned).toBeNull()
})
test('v1 link has no box', () => {
  const old = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 1, p: 'fx', d: '4', r: [], f: null, s: {}, rt: {}, n: {} }))
  expect(decodeShare(old, periods)?.owned).toBeNull()
})
test('bad box data is ignored', () => {
  const bad = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 2, p: 'fx', d: '4', r: [], f: null, s: {}, rt: {}, n: {}, o: { '9': 'a', '1': 5, '2': 'b.c' } }))
  expect(decodeShare(bad, periods)?.owned).toEqual({ b: 2, c: 2 })
  const worse = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 2, p: 'fx', d: '4', r: [], f: null, s: {}, rt: {}, n: {}, o: 5 }))
  expect(decodeShare(worse, periods)?.owned).toEqual({})
})
test('readShareHash: missing short link', () => {
  expect(readShareHash('#plan-missing', periods)).toEqual({ status: 'missing' })
})
test('readShareHash', () => {
  expect(readShareHash('#plan=' + encodePlan(full, { a: 1 }), periods)).toEqual({ status: 'ok', plan: full, owned: { a: 1 }, cones: {} })
  expect(readShareHash('#plan=zzz', periods)).toEqual({ status: 'broken' })
  expect(readShareHash('', periods)).toEqual({ status: 'none' })
  expect(readShareHash('#other', periods)).toEqual({ status: 'none' })
})

test('readShareHash reports an unknown period', () => {
  expect(readShareHash('#plan=' + encodePlan({ ...full, periodId: 'p99' }, null), periods)).toEqual({ status: 'unknownPeriod' })
})
test('friend Eidolon survives a share link, and old links without it still load', () => {
  const p = { ...fxPlan({ friend: 'kafka' }), friendE: 6 }
  expect(decodePlan(encodePlan(p, null), periods)?.friendE).toBe(6)
  expect(decodePlan(encodePlan(fxPlan({ friend: 'kafka' }), null), periods)?.friendE ?? null).toBeNull()
})

describe('currentPlanLink', () => {
  it('always points at the site root, whatever page the visitor is on', async () => {
    const { currentPlanLink, encodePlan } = await import('./share')
    history.replaceState(null, '', '/some/page?x=1')
    const plan = { periodId: 'p1', difficulty: '4', roster: ['1'], teams: [['1', null, null, null]], friend: null, friendE: null, slots: {}, stageTeams: {}, route: {}, notes: {} } as never
    expect(currentPlanLink(plan, null)).toBe(`${location.origin}/#plan=${encodePlan(plan, null)}`)
  })
})

test('teams survive a share link round trip, gaps and friend spot included', () => {
  const teams = Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
  teams[0] = ['c01', null, 'kafka', 'c02']; teams[3][3] = 'c03'
  const plan = fxPlan({ teams, friend: 'kafka', roster: ['c01', 'c02', 'c03'] })
  const back = decodePlan(encodePlan(plan, null), [fx.period])!
  expect(back.teams).toEqual(teams)
  expect(back.friend).toBe('kafka')
  expect(back.roster).toEqual(['c01', 'c02', 'c03'])
})
test('an old link (flat roster, friend only in f) packs in order', () => {
  const old = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 1, p: 'fx', d: '4', r: ['c01', 'c02', 'c03', 'c04', 'c05'], f: 'kafka', s: {}, rt: {}, n: {} }))
  const p = decodePlan(old, [fx.period])!
  expect(p.teams[0]).toEqual(['c01', 'c02', 'c03', 'c04'])
  expect(p.teams[1]).toEqual(['c05', 'kafka', null, null])
})

describe('old links: each stage copy becomes the best-matching team', () => {
  const ids16 = fxIds(16) // packs into Team 1..4: c01–c04, c05–c08, c09–c12, c13–c16
  // Like the reported Stage 1: three of Team 4 plus one Team 2 character left over from roster edits.
  const stale = [ids16[12], ids16[13], ids16[14], ids16[4]]
  const oldLink = (s: Record<string, string[]>) => LZString.compressToEncodedURIComponent(JSON.stringify({
    v: 2, p: 'fx', d: '4', r: [...ids16, ...Array(8).fill('')], f: null, s, rt: { '7': '7A' }, n: {},
  }))

  test('Stage 1 and Stage 6 open as Team 4', () => {
    const plan = decodePlan(oldLink({ '1': stale, '6': stale }), periods)!
    expect([plan.stageTeams['1'], plan.stageTeams['6']]).toEqual([3, 3])
    expect(plan.slots['1']).toEqual(ids16.slice(12, 16))
  })
  test('a tie or no overlap opens empty', () => {
    const plan = decodePlan(oldLink({ '3': [ids16[0], ids16[1], ids16[4], ids16[5]], '4': ['zz1', 'zz2', '', ''] }), periods)!
    expect([plan.stageTeams['3'], plan.stageTeams['4']]).toEqual([null, null])
    expect(plan.slots['4']).toEqual([null, null, null, null])
  })
})

test('team names are left out of the link when all are default', () => {
  const raw = JSON.parse(LZString.decompressFromEncodedURIComponent(encodePlan(fxPlan({ roster: ['kafka'] }), null)))
  expect('tn' in raw).toBe(false)
  expect('s' in raw).toBe(false)
})
test('a v3 link with a bad stage team opens that stage empty', () => {
  const bad = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 3, p: 'fx', d: '4', r: ['kafka'], f: null, st: { '1': 0, '2': 42, '3': -1 }, rt: {}, n: {} }))
  const plan = decodePlan(bad, periods)!
  expect([plan.stageTeams['1'], plan.stageTeams['2'], plan.stageTeams['3']]).toEqual([0, null, null])
})

test('own copies of trial characters travel in the link', () => {
  const p = { ...fxPlan({ roster: ['robin', 'kafka'] }), ownTrials: ['robin'] }
  expect(decodePlan(encodePlan(p, null), periods)!.ownTrials).toEqual(['robin'])
  const raw = JSON.parse(LZString.decompressFromEncodedURIComponent(encodePlan(fxPlan({ roster: ['robin'] }), null)))
  expect('ot' in raw).toBe(false)
})

test.each(['constructor', 'toString', '__proto__'])('a crafted difficulty (%s) is a broken link, not a crash', d => {
  const bad = LZString.compressToEncodedURIComponent(JSON.stringify({ v: 3, p: 'fx', d, r: [], f: null, rt: {}, n: {} }))
  expect(readShareHash('#plan=' + bad, periods)).toEqual({ status: 'broken' })
})
test('a link that makes the reader throw is a broken link', () => {
  const trap = { ...fx.period, get difficulties(): never { throw new Error('boom') } }
  expect(readShareHash('#plan=' + encodePlan(full, null), [trap])).toEqual({ status: 'broken' })
})
