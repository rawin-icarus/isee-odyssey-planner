import { fx, fxIds, fxPlan, withStages } from '../test/fixtures'
import { findProblems } from '../rules/problems'
import { migrateAliases } from './aliases'
import { canSwapSlots, normalizePlan, planReducer, type Plan, type PlanAction } from './plan'
import { decodePlan, encodePlan, unpack } from './share'
import LZString from 'lz-string'

const owned = new Set(['kafka', 'ff', ...fxIds(30)])
const reduce = (p: Plan, ...actions: PlanAction[]) =>
  actions.reduce((q, a) => planReducer({ period: fx.period, catalog: fx.catalog, owned })(q, a), p)
const at = (stageId: string, slot: number) => ({ stageId, slot })
const trade = (a: [string, number], b: [string, number]): PlanAction => ({ type: 'swapSlots', from: at(...a), to: at(...b) })

/** Team 1 = c01–c04 on stages 1 and 2, Team 2 = c05–c08 on stages 3 and 4, Team 3 = c09, c10 on stage 5. */
const base = () => withStages(fxPlan({ roster: fxIds(10) }), { '1': 0, '2': 0, '3': 1, '4': 1, '5': 2 })
const traded = () => reduce(base(), trade(['3', 2], ['1', 1]))

test('two stages trade one character; teams and other stages stay the same', () => {
  const p = traded()
  expect(p.slots['1']).toEqual(['c01', 'c07', 'c03', 'c04'])
  expect(p.slots['3']).toEqual(['c05', 'c06', 'c02', 'c08'])
  expect(p.slots['2']).toEqual(['c01', 'c02', 'c03', 'c04'])
  expect(p.slots['4']).toEqual(['c05', 'c06', 'c07', 'c08'])
  expect(p.teams).toEqual(base().teams)
  expect(p.roster).toEqual(base().roster)
  expect(findProblems(p, fx.period, fx.catalog).filter(x => x.kind === 'overUse')).toEqual([])
})
test('dropping on an empty spot of another stage moves the character there', () => {
  const p = reduce(base(), trade(['1', 0], ['5', 2]))
  expect(p.slots['1']).toEqual([null, 'c02', 'c03', 'c04'])
  expect(p.slots['5']).toEqual(['c09', 'c10', 'c01', null])
})
test('trading back leaves no trace', () => {
  const p = reduce(traded(), trade(['3', 2], ['1', 1]))
  expect(p.slots).toEqual(base().slots)
  expect(p).not.toHaveProperty('stageSwaps')
  const moved = reduce(base(), trade(['1', 0], ['5', 2]), trade(['5', 2], ['1', 0]))
  expect(moved).not.toHaveProperty('stageSwaps')
})
test('a swapped character can be traded on again', () => {
  const p = reduce(traded(), trade(['1', 1], ['5', 0]))
  expect(p.slots['1']).toEqual(['c01', 'c09', 'c03', 'c04'])
  expect(p.slots['5']).toEqual(['c07', 'c10', null, null])
  expect(p.stageSwaps!['1']).toHaveLength(1)
})
test('a trade that puts someone twice on a stage is refused with a reason', () => {
  const p = base()
  expect(reduce(p, trade(['1', 0], ['2', 1]))).toBe(p)
  expect(canSwapSlots(p, at('1', 0), at('2', 1), fx.catalog)).toEqual({ ok: false, reason: 'c01-name is already on stage 2' })
  // c07 is on stage 1 now; stage 4 has its own c07, so trading c05 (stage 4) for c07 would double c07 there.
  const t = traded()
  expect(canSwapSlots(t, at('4', 0), at('1', 1), fx.catalog)).toEqual({ ok: false, reason: 'c07-name is already on stage 4' })
})
test('no trade from an empty slot, within one stage, or with a stage that has no team', () => {
  const p = base()
  for (const a of [trade(['5', 3], ['1', 0]), trade(['1', 0], ['1', 1]), trade(['1', 0], ['6', 0]), trade(['1', 0], ['99', 0]), trade(['1', 0], ['3', 9])]) {
    expect(reduce(p, a)).toBe(p)
  }
  expect(canSwapSlots(p, at('1', 0), at('6', 0), fx.catalog)).toEqual({ ok: false, reason: 'Put a team on stage 6 first' })
})
test('Reset returns only that stage to its team', () => {
  const p = reduce(traded(), { type: 'resetStage', stageId: '1' })
  expect(p.slots['1']).toEqual(['c01', 'c02', 'c03', 'c04'])
  expect(p.slots['3']).toEqual(['c05', 'c06', 'c02', 'c08'])
  expect(reduce(p, { type: 'resetStage', stageId: '1' })).toBe(p)
  expect(reduce(p, { type: 'resetStage', stageId: '3' })).not.toHaveProperty('stageSwaps')
})
test('reordering a team keeps the same person swapped', () => {
  const p = reduce(traded(), { type: 'moveTeamSpot', from: { team: 0, spot: 1 }, to: { team: 0, spot: 0 } })
  expect(p.slots['1']).toEqual(['c07', 'c01', 'c03', 'c04'])
})
test('the rest of an edited stage still follows its team', () => {
  const p = reduce(traded(), { type: 'swapIntoTeam', charId: 'c11', team: 0, spot: 3 })
  expect(p.slots['1']).toEqual(['c01', 'c07', 'c03', 'c11'])
})
test('a swap ends when either character leaves the roster', () => {
  const inGone = reduce(traded(), { type: 'toggleRoster', charId: 'c07' })
  expect(inGone.slots['1']).toEqual(['c01', 'c02', 'c03', 'c04'])
  const outGone = reduce(traded(), { type: 'toggleRoster', charId: 'c02' })
  expect(outGone.slots['1']).toEqual(['c01', null, 'c03', 'c04'])
  expect(outGone.slots['3']).toEqual(['c05', 'c06', 'c07', 'c08'])
  expect(outGone).not.toHaveProperty('stageSwaps')
  expect(reduce(traded(), { type: 'clearRoster' })).not.toHaveProperty('stageSwaps')
})
test('making the trade permanent on the Roster tab never doubles anyone', () => {
  const p = reduce(traded(), { type: 'moveTeamSpot', from: { team: 1, spot: 2 }, to: { team: 0, spot: 1 } })
  expect(p.slots['1']).toEqual(['c01', 'c07', 'c03', 'c04'])
  expect(p.slots['3']).toEqual(['c05', 'c06', 'c02', 'c08'])
  expect(p).not.toHaveProperty('stageSwaps')
})
test('moving the swapped-in character into another spot of that team drops the swap', () => {
  const p = reduce(traded(), { type: 'moveTeamSpot', from: { team: 1, spot: 2 }, to: { team: 0, spot: 3 } })
  expect(p.slots['1']).toEqual(['c01', 'c02', 'c03', 'c07'])
})
test('filling the empty team spot a character was moved into ends that move', () => {
  const p = reduce(base(), trade(['1', 0], ['5', 2]), { type: 'addToTeam', charId: 'c11', team: 2, spot: 2 })
  expect(p.slots['5']).toEqual(['c09', 'c10', 'c11', null])
})
test('swaps travel with the team between stages', () => {
  const moved = reduce(traded(), { type: 'moveTeam', from: '1', to: '6' })
  expect(moved.slots['6']).toEqual(['c01', 'c07', 'c03', 'c04'])
  expect(moved.stageSwaps).not.toHaveProperty('1')
  const swapped = reduce(traded(), { type: 'swapTeams', from: '1', to: '4' })
  expect(swapped.slots['4']).toEqual(['c01', 'c07', 'c03', 'c04'])
  expect(swapped.slots['1']).toEqual(['c05', 'c06', 'c07', 'c08'])
})
test('placing a team, clearing a stage and clearing all stages drop swaps', () => {
  expect(reduce(traded(), { type: 'placeTeam', team: 0, stageId: '1' }).slots['1']).toEqual(['c01', 'c02', 'c03', 'c04'])
  const back = reduce(traded(), { type: 'clearStage', stageId: '1' }, { type: 'placeTeam', team: 0, stageId: '1' })
  expect(back.slots['1']).toEqual(['c01', 'c02', 'c03', 'c04'])
  expect(reduce(traded(), { type: 'clearStages' })).not.toHaveProperty('stageSwaps')
})
test('changing the friend keeps the spot they were swapped into', () => {
  const start = withStages(fxPlan({ roster: fxIds(8), friend: 'kafka' }), { '1': 0, '5': 2 })
  const p = reduce(start, trade(['5', 0], ['1', 0]), { type: 'setFriend', charId: 'ff' })
  expect(p.slots['1']).toEqual(['ff', 'c02', 'c03', 'c04'])
  expect(p.slots['5'][0]).toBe('c01')
})
test('swaps survive a reload and a share link', () => {
  const p = traded()
  expect(normalizePlan(JSON.parse(JSON.stringify(p)), fx.period)).toEqual(p)
  expect(decodePlan(encodePlan(p, null), [fx.period])).toEqual(p)
  const moved = reduce(base(), trade(['1', 0], ['5', 2]))
  expect(decodePlan(encodePlan(moved, null), [fx.period])).toEqual(moved)
})
test('a plan without swaps saves and shares exactly as before', () => {
  expect(normalizePlan(base(), fx.period)).not.toHaveProperty('stageSwaps')
  expect(unpack(encodePlan(base(), null))).not.toHaveProperty('sw')
})
test('damaged swaps are dropped, never crash, and never show a stranger', () => {
  const bad = (stageSwaps: unknown) => normalizePlan({ ...base(), stageSwaps }, fx.period)!
  for (const raw of ['x', [], null, 5, { '1': 'x' }, { '1': [null, 4, 'a', {}] }, { '99': [{ out: 'c01', in: 'c05' }] },
    { '1': [{ out: 'c01', in: 'stranger' }] }, { '1': [{ out: 'c05', in: 'c06' }] }, { '1': [{ out: 'c01', in: 'c02' }] },
    { '1': [{ out: null, in: 'c05', spot: 0 }] }, { '1': [{ out: null, in: 'c05', spot: 99 }] }, { '6': [{ out: 'c01', in: 'c05' }] }]) {
    expect(bad(raw).slots).toEqual(base().slots)
    expect(bad(raw)).not.toHaveProperty('stageSwaps')
  }
  const c = unpack(encodePlan(traded(), null))!
  for (const sw of ['x', { '1': 'x' }, { '1': [1, null] }, { '1': [['c01']] }]) {
    const link = LZString.compressToEncodedURIComponent(JSON.stringify({ ...c, sw }))
    expect(decodePlan(link, [fx.period])!.slots).toEqual(base().slots)
  }
})
test('a preview id inside a swap becomes the real one', () => {
  const p = migrateAliases(traded(), null, { c07: 'c20', c02: 'c21' }).plan
  expect(p.slots['1']).toEqual(['c01', 'c20', 'c03', 'c04'])
  expect(p.slots['3']).toEqual(['c05', 'c06', 'c21', 'c08'])
})
// Reported case: c04 goes to Team 2's stage, then comes back by trading with c03, a teammate.
const homeAgain = () => reduce(base(), trade(['1', 3], ['3', 3]), trade(['3', 3], ['1', 2]))
test('a character back on their own team is not a swap, even via another place: only the visitor is', () => {
  const p = homeAgain()
  expect(p.slots['1']).toEqual(['c01', 'c02', 'c08', 'c04'])
  expect(p.slots['3']).toEqual(['c05', 'c06', 'c07', 'c03'])
  expect(p.stageSwaps).toEqual({ '1': [{ out: 'c03', in: 'c08' }], '3': [{ out: 'c08', in: 'c03' }] })
})
test('once everyone is home, by any route, the stage is no longer edited', () => {
  const p = reduce(homeAgain(), trade(['3', 3], ['1', 2]))
  expect(p.slots).toEqual(base().slots)
  expect(p).not.toHaveProperty('stageSwaps')
})
test('coming home while a place is empty leaves the right place empty', () => {
  // c01 moves to stage 5, then comes back by trading with c02: c02 is the one away now.
  const p = reduce(base(), trade(['1', 0], ['5', 2]), trade(['5', 2], ['1', 1]))
  expect(p.slots['1']).toEqual(['c01', null, 'c03', 'c04'])
  expect(p.slots['5']).toEqual(['c09', 'c10', 'c02', null])
  expect(p.stageSwaps!['1']).toEqual([{ out: 'c02', in: null }])
})
test('a saved plan from before this fix opens tidied', () => {
  const old = { ...base(), stageSwaps: { '1': [{ out: 'c04', in: 'c08' }, { out: 'c03', in: 'c04' }] } }
  expect(normalizePlan(old, fx.period)!.stageSwaps).toEqual({ '1': [{ out: 'c03', in: 'c08' }] })
})
