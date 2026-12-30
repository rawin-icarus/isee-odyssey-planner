import { fx, fxPlan } from '../test/fixtures'
import { charsLink, readChars } from './charsLink'
import { mergeCones, packCones, readCones, renameCones, unpackCones } from './cones'
import { canUseOwnCopy, normalizePlan, planReducer, type Plan, type PlanAction } from './plan'
import { decodeShare, encodePlan } from './share'
import { loadCones, saveCones } from './storage'

const A = { id: '23025', s: 1 }, B = { id: '21004', s: 5 }
const reduce = (p: Plan, a: PlanAction, period = fx.period) => planReducer({ period, catalog: fx.catalog, owned: new Set(['robin', 'kafka']) })(p, a)

test('reading drops anything that is not a light cone', () => {
  expect(readCones({ kafka: A, a: { id: 5, s: 1 }, b: { id: '1', s: 6 }, c: null, d: { id: '../x', s: 1 } })).toEqual({ kafka: A })
  for (const bad of [null, 'x', [A], 5]) expect(readCones(bad)).toEqual({})
})
test('links round trip, and bad entries are dropped', () => {
  expect(unpackCones(packCones({ kafka: A, ff: B }))).toEqual({ kafka: A, ff: B })
  expect(unpackCones({ kafka: '23025', ff: 'x.1', topaz: 5, robin: '1.9' })).toEqual({})
})
test('merging changes only the characters in the file', () => {
  expect(mergeCones({ kafka: A, ff: A, topaz: A }, { kafka: B }, ['kafka', 'ff'])).toEqual({ kafka: B, topaz: A })
  expect(mergeCones({ kafka: A }, undefined, ['kafka'])).toEqual({ kafka: A })
})
test('preview ids become real ids', () => expect(renameCones({ 'pre-x': A, ff: B }, { 'pre-x': '1500' })).toEqual({ '1500': A, ff: B }))
test('saved light cones survive a reload; nothing or junk saved is empty', () => {
  expect(loadCones()).toEqual({})
  saveCones({ kafka: A })
  expect(loadCones()).toEqual({ kafka: A })
  localStorage.setItem('iop.cones.v1', '[1]')
  expect(loadCones()).toEqual({})
})

test('the plan keeps light cones for the friend and trial characters only, and forgets them when they leave', () => {
  let p = fxPlan({ roster: ['robin', 'kafka'], friend: 'ff' })
  for (const charId of ['robin', 'ff', 'kafka']) p = reduce(p, { type: 'setPlanCone', charId, cone: A })
  expect(p.cones).toEqual({ robin: A, ff: A })
  expect(normalizePlan(JSON.parse(JSON.stringify(p)), fx.period)!.cones).toEqual(p.cones)
  expect(reduce(p, { type: 'setPlanCone', charId: 'ff', cone: null }).cones).toEqual({ robin: A })
  p = reduce(p, { type: 'setFriend', charId: null })
  expect(p.cones).toEqual({ robin: A })
  expect(reduce(p, { type: 'toggleRoster', charId: 'robin' }).cones).toBeUndefined()
})
test('switching a trial to your own copy and back keeps the trial light cone', () => {
  let p = reduce(fxPlan({ roster: ['robin'] }), { type: 'setPlanCone', charId: 'robin', cone: A })
  p = reduce(p, { type: 'setTrialCopy', charId: 'robin', own: true })
  expect(p.ownTrials).toEqual(['robin'])
  p = reduce(p, { type: 'setTrialCopy', charId: 'robin', own: false })
  expect(p.ownTrials).toBeUndefined()
  expect(p.cones).toEqual({ robin: A })
})
test('your own copy needs owning, and room when trials do not count', () => {
  const p = fxPlan({ roster: ['robin'] })
  const use = (owned: string[], period = fx.period, plan = p) => canUseOwnCopy(plan, period, new Set(owned), 'robin')
  expect(use(['robin']).ok).toBe(true)
  expect(use([]).ok).toBe(false)
  const free = { ...fx.period, rules: { ...fx.period.rules, trialsCountTowardRoster: false }, difficulties: { '4': { ...fx.period.difficulties['4'], roster: 1 } } }
  // A roster of 1 has one team box: any more would be extras.
  const full = fxPlan({ roster: ['robin', 'kafka'], teams: [['robin', 'kafka', null, null]] })
  expect(use(['robin'], free, full)).toEqual({ ok: false, reason: 'Roster full (1/1)' })
  expect(reduce(full, { type: 'setTrialCopy', charId: 'robin', own: true }, free)).toBe(full)
})

test('a plan link carries the light cones of placed characters and the plan’s own', () => {
  const p = { ...fxPlan({ roster: ['robin', 'kafka'], friend: 'ff' }), cones: { ff: B } }
  const d = decodeShare(encodePlan(p, { kafka: 0, topaz: 1 }, { kafka: A, topaz: B }), [fx.period])!
  expect(d.cones).toEqual({ kafka: A })
  expect(d.plan.cones).toEqual({ ff: B })
})
test('a plan link without light cones opens as before', () => {
  const d = decodeShare(encodePlan(fxPlan({ roster: ['kafka'] }), null), [fx.period])!
  expect(d.cones).toEqual({})
  expect('cones' in d.plan).toBe(false)
})
test('a full roster with light cones still fits a short link (10 KB)', () => {
  const ids = Array.from({ length: 24 }, (_, i) => String(1001 + i * 13))
  const owned = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [String(1001 + i * 13), i % 7]))
  const cones = Object.fromEntries(ids.map((id, i) => [id, { id: String(23000 + i * 7), s: (i % 5) + 1 }]))
  const p = fxPlan({ roster: ids, teamNotes: Array(6).fill('n0te '.repeat(40)) })
  expect(encodePlan(p, owned, cones).length).toBeLessThan(5000)
})
test('a characters link carries your light cones, of ticked characters only; an old link says nothing about them', () => {
  const link = charsLink({ kafka: 0 }, '/', { kafka: A, ff: B })
  expect(readChars(link, fx.catalog)).toEqual({ status: 'ok', owned: { kafka: 0 }, unknownIds: [], cones: { kafka: A } })
  expect(readChars(charsLink({ kafka: 0 }, '/'), fx.catalog)).not.toHaveProperty('cones')
})
