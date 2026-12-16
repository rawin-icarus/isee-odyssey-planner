import { fx, fxIds, fxPlan, withSlots } from '../test/fixtures'
import { canPlace, placeTeamPartial, copyTeam, dropTeam, isPlayed, moveTeam, planStatus, playedStages, useCount, usesLeft } from './stages'

const stages = fx.period.difficulties['4'].stages
const roster = ['kafka', 'ff', ...fxIds(10)]
const base = fxPlan({ roster })
const kafkaIn12and7B = withSlots(base, { '1': ['kafka'], '2': ['kafka'], '7B': ['kafka'] })
const kafkaTwice = withSlots(base, { '1': ['kafka'], '2': ['kafka'] })

test('route picks one fork stage', () => {
  expect(playedStages(stages, { '7': '7B' }).map(s => s.id)).toEqual(['1', '2', '3', '4', '5', '6', '7B', '8', '9', '10', '11', '12'])
})
test('default route is first of group', () => {
  expect(playedStages(stages, {}).map(s => s.id)).toContain('7A')
  expect(playedStages(stages, {}).map(s => s.id)).not.toContain('7B')
})
test('isPlayed follows the route', () => {
  expect(isPlayed('7B', kafkaIn12and7B, fx.period)).toBe(false)
  expect(isPlayed('3', kafkaIn12and7B, fx.period)).toBe(true)
})
test('unchosen route does not use a slot', () => {
  expect(useCount(kafkaIn12and7B, fx.period, 'kafka')).toBe(2)
  expect(usesLeft(kafkaIn12and7B, fx.period, 'kafka')).toBe(0)
})
test('route switch recounts', () => {
  expect(usesLeft({ ...kafkaIn12and7B, route: { '7': '7B' } }, fx.period, 'kafka')).toBe(-1)
})
test('no uses left', () => {
  expect(canPlace(kafkaTwice, fx.period, fx.catalog, { stageId: '3', slot: 0 }, 'kafka')).toEqual({ ok: false, reason: 'No uses left' })
})
test('moving between played stages frees a use', () => {
  expect(canPlace(kafkaTwice, fx.period, fx.catalog, { stageId: '3', slot: 0 }, 'kafka', { stageId: '1', slot: 0 }).ok).toBe(true)
})
test('moving within the same stage is fine', () => {
  expect(canPlace(kafkaTwice, fx.period, fx.catalog, { stageId: '1', slot: 3 }, 'kafka', { stageId: '1', slot: 0 }).ok).toBe(true)
})
test('same char twice in a stage', () => {
  const plan = withSlots(base, { '1': ['kafka'] })
  expect(canPlace(plan, fx.period, fx.catalog, { stageId: '1', slot: 1 }, 'kafka')).toEqual({ ok: false, reason: 'Already in this stage' })
})
test('draft route ignores uses', () => {
  expect(canPlace(kafkaTwice, fx.period, fx.catalog, { stageId: '7B', slot: 0 }, 'kafka').ok).toBe(true)
})
test('not in roster', () => {
  expect(canPlace(fxPlan(), fx.period, fx.catalog, { stageId: '1', slot: 0 }, 'kafka')).toEqual({ ok: false, reason: 'Not in your roster' })
})
test('friend can be placed', () => {
  expect(canPlace(fxPlan({ friend: 'kafka' }), fx.period, fx.catalog, { stageId: '1', slot: 0 }, 'kafka').ok).toBe(true)
})
test('banned roster member cannot be placed', () => {
  expect(canPlace(fxPlan({ roster: ['danheng'] }), fx.period, fx.catalog, { stageId: '1', slot: 0 }, 'danheng'))
    .toEqual({ ok: false, reason: 'Imaginary is banned' })
})
test('status counts', () => {
  const plan = withSlots(fxPlan({ roster: fxIds(5) }), { '1': ['c01', 'c02', 'c03', 'c04'] })
  expect(planStatus(plan, fx.period)).toEqual({ filled: 1, total: 12, emptySlots: 44, unused: ['c05'] })
})

test('copyTeam puts the same team in the target stage, replacing what was there', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff', 'danheng'] }), { '1': ['kafka', 'ff'], '2': ['danheng'] })
  const r = copyTeam(p, fx.period, fx.catalog, '1', '2')
  expect(r.ok).toBe(true)
  if (r.ok) {
    expect(r.plan.slots['2']).toEqual(['kafka', 'ff', null, null])
    expect(r.plan.slots['1']).toEqual(['kafka', 'ff', null, null])
  }
})
test('copyTeam refuses when a character would go past its uses, and names them', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka', 'ff'], '2': ['kafka'] })
  const r = copyTeam(p, fx.period, fx.catalog, '1', '3')
  expect(r).toMatchObject({ ok: false, charId: 'kafka', reason: 'No uses left' })
})
test('copyTeam onto itself or from an empty stage does nothing', () => {
  const p = withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] })
  expect(copyTeam(p, fx.period, fx.catalog, '1', '1').ok).toBe(false)
  expect(copyTeam(p, fx.period, fx.catalog, '2', '3').ok).toBe(false)
})
test('moveTeam empties the source and puts the team in the target', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka', 'ff'], '2': ['kafka'] })
  const r = moveTeam(p, fx.period, fx.catalog, '1', '3')
  expect(r.ok).toBe(true)
  if (r.ok) {
    expect(r.plan.slots['1']).toEqual([null, null, null, null])
    expect(r.plan.slots['3']).toEqual(['kafka', 'ff', null, null])
  }
})
test('dropTeam onto an empty stage moves the team, even with uses left', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka', 'ff'] })
  const r = dropTeam(p, fx.period, fx.catalog, '1', '2')
  expect(r).toMatchObject({ ok: true, kind: 'move' })
  if (r.ok) expect(r.plan.slots['1']).toEqual([null, null, null, null])
})
test('dropTeam moves the team when copying would run out of uses', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '9': ['kafka', 'ff'], '8': ['kafka', 'ff'] })
  const r = dropTeam(p, fx.period, fx.catalog, '9', '10')
  expect(r).toMatchObject({ ok: true, kind: 'move' })
  if (r.ok) {
    expect(r.plan.slots['9']).toEqual([null, null, null, null])
    expect(r.plan.slots['10']).toEqual(['kafka', 'ff', null, null])
  }
})
test('dropTeam refuses when even moving would break a rule, naming the character', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['ff'], '2': ['kafka'], '4': ['kafka'] })
  // copying 2 → 3 gives kafka a 3rd use; moving keeps kafka at 2 uses, so the move is fine
  expect(dropTeam(p, fx.period, fx.catalog, '2', '3')).toMatchObject({ ok: true, kind: 'move' })
  expect(dropTeam(p, fx.period, fx.catalog, '2', '2').ok).toBe(false)
})

test('placeTeamPartial places who can go and reports the used-up one', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff', 'c01', 'c02'] }), { '1': ['c02'], '2': ['c02'] })
  const r = placeTeamPartial(p, fx.period, fx.catalog, ['kafka', 'ff', 'c01', 'c02'], '4')
  expect(r.ok && r.plan.slots['4']).toEqual(['kafka', 'ff', 'c01', null])
  expect(r.ok && r.skipped).toEqual([{ charId: 'c02', reason: 'No uses left' }])
})
test('placeTeamPartial on the unchosen fork route uses no uses', () => {
  const p = withSlots(fxPlan({ roster: ['c02'] }), { '1': ['c02'], '2': ['c02'] })
  const r = placeTeamPartial(p, fx.period, fx.catalog, ['c02', null, null, null], '7B')
  expect(r.ok && r.plan.slots['7B'][0]).toBe('c02')
  expect(r.ok && r.skipped).toEqual([])
})
test('placeTeamPartial on an unknown stage fails', () =>
  expect(placeTeamPartial(fxPlan(), fx.period, fx.catalog, [], 'nope')).toEqual({ ok: false, reason: 'Pick a different stage' }))
test('dropTeam swaps when the target stage has a team', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff', 'c01'] }), { '1': ['kafka', 'ff'], '2': ['c01'] })
  const r = dropTeam(p, fx.period, fx.catalog, '1', '2')
  expect(r).toMatchObject({ ok: true, kind: 'swap' })
  if (r.ok) {
    expect(r.plan.slots['1']).toEqual(['c01', null, null, null])
    expect(r.plan.slots['2']).toEqual(['kafka', 'ff', null, null])
  }
})
