import { fx, fxIds, fxPlan, withSlots } from '../test/fixtures'
import { canAddToTeam, canSwapIntoTeam, emptyPlan, normalizePlan, planReducer, type Plan, type PlanAction } from './plan'

const owned = new Set(['kafka', 'ff', 'danheng'])
const reduce = (p: Plan, a: PlanAction) => planReducer({ period: fx.period, catalog: fx.catalog, owned })(p, a)

test('emptyPlan has null slots and default route', () => {
  const p = emptyPlan(fx.period)
  expect(p).toMatchObject({ v: 1, periodId: 'fx', difficulty: '4', roster: [], friend: null, route: { '7': '7A' }, notes: {} })
  expect(Object.keys(p.slots)).toHaveLength(13)
  expect(p.slots['12']).toEqual([null, null, null, null])
})
test('emptyPlan has 6 empty team boxes', () =>
  expect(emptyPlan(fx.period).teams).toEqual(Array.from({ length: 6 }, () => [null, null, null, null])))
test('old saved plan without teams packs roster then friend, nothing lost', () => {
  const raw = { ...fxPlan({ roster: fxIds(24), friend: 'kafka' }), teams: undefined }
  const p = normalizePlan(raw, fx.period)!
  expect(p.teams.slice(0, 6).flat()).toEqual(fxIds(24))
  expect(p.teams[6][0]).toBe('kafka')
  expect(p.roster).toEqual(fxIds(24))
})
test('saved teams round-trip with their gaps', () => {
  const teams = [['c01', null, 'c02', null], ...Array.from({ length: 5 }, () => [null, null, null, null])]
  const p = normalizePlan({ ...fxPlan(), teams, roster: ['c01', 'c02'] }, fx.period)!
  expect(p.teams[0]).toEqual(['c01', null, 'c02', null])
  expect(p.roster).toEqual(['c01', 'c02'])
})
test('saved teams missing a roster member get it packed in', () => {
  const teams = [['c01', null, null, null], ...Array.from({ length: 5 }, () => [null, null, null, null])]
  const p = normalizePlan({ ...fxPlan(), teams, roster: ['c01', 'c02'] }, fx.period)!
  expect(p.teams[0]).toEqual(['c01', 'c02', null, null])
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
  const p = withSlots(fxPlan({ friend: 'kafka' }), { '1': ['kafka', 'c01'], '2': ['ff'] })
  const r = reduce(p, { type: 'setFriend', charId: 'ff' })
  expect(r.friend).toBe('ff')
  expect(r.slots['1']).not.toContain('kafka')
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

const boxes = () => Array.from({ length: 6 }, () => [null, null, null, null] as (string | null)[])
test('addToTeam fills the chosen team, roster follows team order', () => {
  let p = reduce(fxPlan(), { type: 'addToTeam', charId: 'ff', team: 2 })
  p = reduce(p, { type: 'addToTeam', charId: 'kafka' })
  expect(p.teams[0][0]).toBe('kafka')
  expect(p.teams[2][0]).toBe('ff')
  expect(p.roster).toEqual(['kafka', 'ff'])
})
test('addToTeam on a full team returns the same plan', () => {
  const teams = boxes(); teams[0] = ['c01', 'c02', 'c03', 'c04']
  const p = fxPlan({ teams, roster: ['c01', 'c02', 'c03', 'c04'] })
  expect(reduce(p, { type: 'addToTeam', charId: 'kafka', team: 0 })).toBe(p)
})
test('addToTeam into a filled spot goes to the first empty spot of that team', () => {
  const p = reduce(fxPlan({ roster: ['ff'] }), { type: 'addToTeam', charId: 'kafka', team: 0, spot: 0 })
  expect(p.teams[0]).toEqual(['ff', 'kafka', null, null])
})
test('addToTeam of someone already in a team returns the same plan', () => {
  const p = fxPlan({ roster: ['kafka'] })
  expect(reduce(p, { type: 'addToTeam', charId: 'kafka', team: 3 })).toBe(p)
})
test('canAddToTeam names a full team', () => {
  const teams = boxes(); teams[1] = ['c01', 'c02', 'c03', 'c04']
  const p = fxPlan({ teams, roster: ['c01', 'c02', 'c03', 'c04'] })
  expect(canAddToTeam(p, fx.period, fx.catalog, owned, 'kafka', 1)).toEqual({ ok: false, reason: 'Team 2 is full' })
  expect(canAddToTeam(p, fx.period, fx.catalog, owned, 'danheng')).toEqual({ ok: false, reason: 'Imaginary is banned' })
})
test('removing a teamed character clears spot, roster and stages', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '1': ['kafka'], '4': [null, 'kafka'] })
  const r = reduce(p, { type: 'toggleRoster', charId: 'kafka' })
  expect(r.teams[0]).toEqual([null, 'ff', null, null])
  expect(r.roster).toEqual(['ff'])
  expect(r.slots['1'][0]).toBeNull()
  expect(r.slots['4'][1]).toBeNull()
})
test('moveTeamSpot swaps between teams and leaves stages alone', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff', 'c01', 'c02', 'c03'] }), { '1': ['kafka'] })
  const r = reduce(p, { type: 'moveTeamSpot', from: { team: 0, spot: 0 }, to: { team: 1, spot: 0 } })
  expect(r.teams[0][0]).toBe('c03')
  expect(r.teams[1][0]).toBe('kafka')
  expect(r.roster).toEqual(['c03', 'ff', 'c01', 'c02', 'kafka'])
  expect(r.slots['1'][0]).toBe('kafka')
})
test('moveTeamSpot onto an empty spot moves', () => {
  const r = reduce(fxPlan({ roster: ['kafka'] }), { type: 'moveTeamSpot', from: { team: 0, spot: 0 }, to: { team: 5, spot: 3 } })
  expect(r.teams[0][0]).toBeNull()
  expect(r.teams[5][3]).toBe('kafka')
})
test('changing the friend reuses their spot and stage places', () => {
  const teams = boxes(); teams[2][1] = 'kafka'
  const p = withSlots(fxPlan({ friend: 'kafka', teams }), { '1': ['kafka'] })
  const r = reduce(p, { type: 'setFriend', charId: 'ff' })
  expect(r.teams[2][1]).toBe('ff')
  expect(r.slots['1'][0]).toBe('ff')
  expect(r.roster).toEqual([])
})
test('a new friend goes into the chosen team', () => {
  const r = reduce(fxPlan(), { type: 'setFriend', charId: 'kafka', team: 4 })
  expect(r.teams[4][0]).toBe('kafka')
  expect(r.roster).toEqual([])
})
test('clearing the friend empties their spot', () => {
  const r = reduce(fxPlan({ friend: 'kafka' }), { type: 'setFriend', charId: null })
  expect(r.teams.flat().filter(Boolean)).toEqual([])
})
test('clearStages keeps the teams', () => {
  const r = reduce(withSlots(fxPlan({ roster: ['kafka'] }), { '1': ['kafka'] }), { type: 'clearStages' })
  expect(r.teams[0][0]).toBe('kafka')
})
test('placeTeam action replaces the stage from a team box', () => {
  const p = withSlots(fxPlan({ roster: ['kafka', 'ff'] }), { '3': ['c09'] })
  expect(reduce(p, { type: 'placeTeam', team: 0, stageId: '3' }).slots['3']).toEqual(['kafka', 'ff', null, null])
})

test('swapIntoTeam replaces the occupant, who leaves the roster; the newcomer takes their stage places', () => {
  const teams = boxes(); teams[0] = ['c01', 'c02', 'c03', 'c04']
  const p = withSlots(fxPlan({ teams, roster: ['c01', 'c02', 'c03', 'c04'] }), { '1': ['c02'] })
  const r = reduce(p, { type: 'swapIntoTeam', charId: 'kafka', team: 0, spot: 1 })
  expect(r.teams[0]).toEqual(['c01', 'kafka', 'c03', 'c04'])
  expect(r.roster).toEqual(['c01', 'kafka', 'c03', 'c04'])
  expect(r.slots['1'][0]).toBe('kafka')
})
test('swapIntoTeam works when the roster is full', () => {
  const teams = boxes().map((_, t) => fxIds(24).slice(t * 4, t * 4 + 4) as (string | null)[])
  const p = fxPlan({ teams, roster: fxIds(24) })
  expect(canAddToTeam(p, fx.period, fx.catalog, owned, 'kafka', 0).ok).toBe(false)
  expect(canSwapIntoTeam(p, fx.period, fx.catalog, owned, 'kafka', { team: 0, spot: 0 }).ok).toBe(true)
  expect(reduce(p, { type: 'swapIntoTeam', charId: 'kafka', team: 0, spot: 0 }).teams[0][0]).toBe('kafka')
})
test('swapIntoTeam onto the friend clears the friend', () => {
  const teams = boxes(); teams[0] = ['ff', null, null, null]
  const r = reduce(fxPlan({ friend: 'ff', teams }), { type: 'swapIntoTeam', charId: 'kafka', team: 0, spot: 0 })
  expect(r.friend).toBeNull()
  expect(r.teams[0][0]).toBe('kafka')
})
test('swapIntoTeam onto an empty spot just adds there', () => {
  const r = reduce(fxPlan({ roster: ['ff'] }), { type: 'swapIntoTeam', charId: 'kafka', team: 0, spot: 2 })
  expect(r.teams[0]).toEqual(['ff', null, 'kafka', null])
})
test('swapIntoTeam with an ineligible character returns the same plan', () => {
  const p = fxPlan({ roster: ['ff'] })
  expect(reduce(p, { type: 'swapIntoTeam', charId: 'danheng', team: 0, spot: 0 })).toBe(p)
  expect(canSwapIntoTeam(p, fx.period, fx.catalog, owned, 'danheng', { team: 0, spot: 0 })).toEqual({ ok: false, reason: 'Imaginary is banned' })
})

// A team spot keeps its stage places: whoever fills it next takes them over.
const fullTeam0 = () => { const t = boxes(); t[0] = ['c01', 'c02', 'c03', 'c04']; return t }
test('swapIntoTeam: the new character takes the old one\'s stage places', () => {
  const p = withSlots(fxPlan({ teams: fullTeam0(), roster: ['c01', 'c02', 'c03', 'c04'] }), { '1': ['c01', 'c02'], '4': [null, null, 'c02'] })
  const r = reduce(p, { type: 'swapIntoTeam', charId: 'kafka', team: 0, spot: 1 })
  expect(r.slots['1']).toEqual(['c01', 'kafka', null, null])
  expect(r.slots['4']).toEqual([null, null, 'kafka', null])
})
test('tapping a member out, then a new one into that spot, refills their stage places', () => {
  const p = withSlots(fxPlan({ teams: fullTeam0(), roster: ['c01', 'c02', 'c03', 'c04'] }), { '1': ['c01', 'c02'] })
  const out = reduce(p, { type: 'toggleRoster', charId: 'c02' })
  expect(out.slots['1']).toEqual(['c01', null, null, null])
  const back = reduce(out, { type: 'addToTeam', charId: 'kafka', team: 0 })
  expect(back.teams[0]).toEqual(['c01', 'kafka', 'c03', 'c04'])
  expect(back.slots['1']).toEqual(['c01', 'kafka', null, null])
  expect(back.gaps ?? {}).toEqual({})
})
test('a refilled spot skips stage places taken in the meantime', () => {
  const p = withSlots(fxPlan({ teams: fullTeam0(), roster: ['c01', 'c02', 'c03', 'c04'] }), { '1': ['c01', 'c02'], '2': ['c02'] })
  let r = reduce(p, { type: 'toggleRoster', charId: 'c02' })
  r = reduce(r, { type: 'place', stageId: '1', slot: 1, charId: 'c03' })
  r = reduce(r, { type: 'addToTeam', charId: 'kafka', team: 0 })
  expect(r.slots['1']).toEqual(['c01', 'c03', null, null])
  expect(r.slots['2']).toEqual(['kafka', null, null, null])
})
test('changing the friend hands their stage places to the new friend', () => {
  const t = boxes(); t[0] = ['kafka', null, null, null]
  const p = withSlots(fxPlan({ friend: 'kafka', teams: t }), { '1': ['kafka'] })
  expect(reduce(p, { type: 'setFriend', charId: 'ff' }).slots['1'][0]).toBe('ff')
})
test('moving a team spot carries its open stage places with it', () => {
  const p = withSlots(fxPlan({ teams: fullTeam0(), roster: ['c01', 'c02', 'c03', 'c04', 'c05'] }), { '1': ['c02'] })
  let r = reduce(p, { type: 'toggleRoster', charId: 'c02' })
  r = reduce(r, { type: 'moveTeamSpot', from: { team: 0, spot: 2 }, to: { team: 0, spot: 1 } })
  r = reduce(r, { type: 'addToTeam', charId: 'kafka', team: 0 })
  expect(r.teams[0]).toEqual(['c01', 'c03', 'kafka', 'c04'])
  expect(r.slots['1'][0]).toBe('kafka')
})
test('clearRoster empties teams, friend, stages and open places', () => {
  const p = withSlots(fxPlan({ teams: fullTeam0(), roster: ['c01', 'c02', 'c03', 'c04'] }), { '1': ['c01'] })
  const r = reduce(reduce(p, { type: 'toggleRoster', charId: 'c02' }), { type: 'clearRoster' })
  expect(r.roster).toEqual([])
  expect(r.friend).toBeNull()
  expect(r.slots['1']).toEqual([null, null, null, null])
  expect(r.gaps ?? {}).toEqual({})
})
test('open stage places survive a save and reload', () => {
  const p = reduce(withSlots(fxPlan({ teams: fullTeam0(), roster: ['c01', 'c02', 'c03', 'c04'] }), { '1': ['c02'] }), { type: 'toggleRoster', charId: 'c02' })
  const back = normalizePlan(JSON.parse(JSON.stringify(p)), fx.period)!
  expect(back.gaps).toEqual({ '0:1': [{ stageId: '1', slot: 0 }] })
})

test('a saved plan with a stale stage copy is rebuilt from its best-matching team', () => {
  const ids = fxIds(16)
  const saved = withSlots(fxPlan({ roster: ids }), { '1': [ids[12], ids[13], ids[14], ids[4]] })
  expect(normalizePlan(JSON.parse(JSON.stringify(saved)), fx.period)!.slots['1']).toEqual(ids.slice(12, 16))
})
