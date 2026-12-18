import { fx, fxIds, fxPlan, withSlots, withStages } from '../test/fixtures'
import { findProblems } from '../rules/problems'
import { canAddToTeam, canSwapIntoTeam, emptyPlan, normalizePlan, planReducer, teamName, teamNote, type Plan, type PlanAction } from './plan'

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
test('banned friend rejected', () => {
  const p = fxPlan()
  expect(reduce(p, { type: 'setFriend', charId: 'topaz' })).toBe(p)
})
test('replace swaps the whole plan', () => {
  const other = fxPlan({ roster: ['ff'] })
  expect(reduce(fxPlan(), { type: 'replace', plan: other })).toBe(other)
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
test('moveTeamSpot onto an empty spot moves', () => {
  const r = reduce(fxPlan({ roster: ['kafka'] }), { type: 'moveTeamSpot', from: { team: 0, spot: 0 }, to: { team: 5, spot: 3 } })
  expect(r.teams[0][0]).toBeNull()
  expect(r.teams[5][3]).toBe('kafka')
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

const fullTeam0 = () => { const t = boxes(); t[0] = ['c01', 'c02', 'c03', 'c04']; return t }
const team0Plan = () => fxPlan({ teams: fullTeam0(), roster: ['c01', 'c02', 'c03', 'c04'] })

test('placeTeam points the stage at the team and shows its lineup', () => {
  const r = reduce(fxPlan({ roster: ['kafka', 'ff'] }), { type: 'placeTeam', team: 0, stageId: '3' })
  expect(r.stageTeams['3']).toBe(0)
  expect(r.slots['3']).toEqual(['kafka', 'ff', null, null])
})
test('placeTeam then editing the team on page 1 updates every stage using it', () => {
  let p = reduce(team0Plan(), { type: 'placeTeam', team: 0, stageId: '1' })
  p = reduce(p, { type: 'placeTeam', team: 0, stageId: '6' })
  p = reduce(p, { type: 'toggleRoster', charId: 'c02' })
  expect(p.slots['1']).toEqual(['c01', null, 'c03', 'c04'])
  p = reduce(p, { type: 'addToTeam', charId: 'kafka', team: 0 })
  expect(p.slots['1']).toEqual(['c01', 'kafka', 'c03', 'c04'])
  expect(p.slots['6']).toEqual(p.teams[0])
})
test("moving a character between teams updates both teams' stages", () => {
  const p = withStages(fxPlan({ roster: ['kafka', 'ff', 'c01', 'c02', 'c03'] }), { '1': 0, '2': 1 })
  const r = reduce(p, { type: 'moveTeamSpot', from: { team: 0, spot: 0 }, to: { team: 1, spot: 0 } })
  expect(r.slots['1']).toEqual(r.teams[0])
  expect(r.slots['2'][0]).toBe('kafka')
})
test('an emptied team leaves its stages empty, still pointing to it', () => {
  const r = reduce(withStages(fxPlan({ roster: ['kafka'] }), { '1': 0 }), { type: 'clearRoster' })
  expect(r.stageTeams['1']).toBe(0)
  expect(r.slots['1']).toEqual([null, null, null, null])
})
test('changing or clearing the friend changes every stage their team is on', () => {
  const t = boxes(); t[0] = ['kafka', null, null, null]
  const p = withStages(fxPlan({ friend: 'kafka', teams: t }), { '1': 0 })
  expect(reduce(p, { type: 'setFriend', charId: 'ff' }).slots['1'][0]).toBe('ff')
  expect(reduce(p, { type: 'setFriend', charId: null }).slots['1'][0]).toBeNull()
})
test("swapIntoTeam: the newcomer shows on the team's stages", () => {
  const r = reduce(withStages(team0Plan(), { '1': 0 }), { type: 'swapIntoTeam', charId: 'kafka', team: 0, spot: 1 })
  expect(r.roster).toEqual(['c01', 'kafka', 'c03', 'c04'])
  expect(r.slots['1']).toEqual(['c01', 'kafka', 'c03', 'c04'])
})
test('removing a teamed character clears spot and roster', () => {
  const r = reduce(fxPlan({ roster: ['kafka', 'ff'] }), { type: 'toggleRoster', charId: 'kafka' })
  expect(r.teams[0]).toEqual([null, 'ff', null, null])
  expect(r.roster).toEqual(['ff'])
})
test('clearStage, moveTeam and swapTeams act on stage teams', () => {
  const p = withStages(fxPlan({ roster: fxIds(8) }), { '1': 0, '2': 1 })
  expect(reduce(p, { type: 'clearStage', stageId: '1' }).stageTeams['1']).toBeNull()
  const moved = reduce(p, { type: 'moveTeam', from: '1', to: '3' })
  expect([moved.stageTeams['1'], moved.stageTeams['3']]).toEqual([null, 0])
  expect(moved.slots['3']).toEqual(moved.teams[0])
  const swapped = reduce(p, { type: 'swapTeams', from: '1', to: '2' })
  expect([swapped.stageTeams['1'], swapped.stageTeams['2']]).toEqual([1, 0])
  expect(swapped.slots['1']).toEqual(p.teams[1])
})
test('stage actions on unknown stages or teams return the same plan', () => {
  const p = withStages(fxPlan({ roster: ['kafka'] }), { '1': 0 })
  expect(reduce(p, { type: 'placeTeam', team: 0, stageId: '99' })).toBe(p)
  expect(reduce(p, { type: 'placeTeam', team: 9, stageId: '2' })).toBe(p)
  expect(reduce(p, { type: 'moveTeam', from: '1', to: '99' })).toBe(p)
  expect(reduce(p, { type: 'clearStage', stageId: '99' })).toBe(p)
})
test('clearStages empties every stage but keeps teams, route and notes', () => {
  let p = withStages(fxPlan({ roster: ['kafka', 'ff'] }), { '1': 0, '7B': 0 })
  p = { ...p, notes: { '1': 'hi' }, route: { '7': '7B' } }
  const r = reduce(p, { type: 'clearStages' })
  expect(Object.values(r.stageTeams).every(x => x === null)).toBe(true)
  expect(Object.values(r.slots).flat().every(x => x === null)).toBe(true)
  expect(r.teams[0][0]).toBe('kafka')
  expect(r.notes).toEqual({ '1': 'hi' })
  expect(r.route).toEqual({ '7': '7B' })
})
test('over-use is shown on every stage and flagged, never skipped', () => {
  const r = withStages(fxPlan({ roster: ['kafka'] }), { '1': 0, '2': 0, '3': 0 })
  expect(['1', '2', '3'].map(s => r.slots[s][0])).toEqual(['kafka', 'kafka', 'kafka'])
  expect(findProblems(r, fx.period, fx.catalog).some(x => x.kind === 'overUse' && x.charId === 'kafka')).toBe(true)
})
test('a team on the unchosen fork stage uses no uses', () => {
  const r = withStages(fxPlan({ roster: ['kafka'], route: { '7': '7A' } }), { '1': 0, '2': 0, '7B': 0 })
  expect(findProblems(r, fx.period, fx.catalog).some(x => x.kind === 'overUse')).toBe(false)
})
test('renameTeam caps at 20 and blank means the default name', () => {
  let p = reduce(fxPlan(), { type: 'renameTeam', team: 1, name: 'x'.repeat(25) })
  expect(teamName(p, 1)).toBe('x'.repeat(20))
  expect(teamName(p, 0)).toBe('Team 1')
  p = reduce(p, { type: 'renameTeam', team: 1, name: '   ' })
  expect(teamName(p, 1)).toBe('Team 2')
  expect(p.teamNames).toBeUndefined()
  const q = fxPlan()
  expect(reduce(q, { type: 'renameTeam', team: 9, name: 'x' })).toBe(q)
})
test('setTeamNote caps at 100 (stage notes stay at 60), keeps spaces while typing, turns line breaks into spaces; empty everywhere drops it', () => {
  let p = reduce(fxPlan(), { type: 'setTeamNote', team: 1, text: 'x'.repeat(130) })
  expect(teamNote(p, 1)).toHaveLength(100)
  expect(teamNote(p, 0)).toBe('')
  p = reduce(p, { type: 'setTeamNote', team: 1, text: 'Ult first ' })
  expect(teamNote(p, 1)).toBe('Ult first ')
  p = reduce(p, { type: 'setTeamNote', team: 1, text: 'a\nb\r\nc' })
  expect(teamNote(p, 1)).toBe('a b c')
  p = reduce(p, { type: 'setTeamNote', team: 1, text: '' })
  expect(p.teamNotes).toBeUndefined()
  const q = fxPlan()
  expect(reduce(q, { type: 'setTeamNote', team: 9, text: 'x' })).toBe(q)
})
test('clearRoster keeps team notes', () => {
  const p = reduce(fxPlan({ roster: ['kafka'] }), { type: 'setTeamNote', team: 0, text: 'Ult first' })
  expect(teamNote(reduce(p, { type: 'clearRoster' }), 0)).toBe('Ult first')
})
test('team notes survive a save and reload; bad ones are cleaned', () => {
  const p = reduce(fxPlan({ roster: ['kafka'] }), { type: 'setTeamNote', team: 2, text: 'Ult first' })
  expect(teamNote(normalizePlan(JSON.parse(JSON.stringify(p)), fx.period)!, 2)).toBe('Ult first')
  const raw = { ...fxPlan(), teamNotes: [5, 'y'.repeat(130), ...Array(20).fill('extra')] }
  const back = normalizePlan(raw, fx.period)!
  expect(teamNote(back, 0)).toBe('')
  expect(teamNote(back, 1)).toHaveLength(100)
  expect(back.teamNotes!.length).toBe(back.teams.length)
  expect(normalizePlan({ ...fxPlan(), teamNotes: 'nope' }, fx.period)!.teamNotes).toBeUndefined()
})
test('route and note', () => {
  const p = fxPlan({ roster: ['kafka'] })
  expect(reduce(p, { type: 'setRoute', group: '7', stageId: '7B' }).route['7']).toBe('7B')
  expect(reduce(p, { type: 'setNote', stageId: '1', text: 'x'.repeat(80) }).notes['1']).toHaveLength(60)
})
test('saved stage teams and team names survive a save and reload', () => {
  const p = reduce(withStages(fxPlan({ roster: ['kafka', 'ff'] }), { '1': 0 }), { type: 'renameTeam', team: 0, name: 'Boss DPS' })
  const back = normalizePlan(JSON.parse(JSON.stringify(p)), fx.period)!
  expect(back.stageTeams['1']).toBe(0)
  expect(back.slots['1']).toEqual(['kafka', 'ff', null, null])
  expect(teamName(back, 0)).toBe('Boss DPS')
})
test('saved stage teams naming a missing team, and bad team names, are dropped', () => {
  const raw = { ...fxPlan({ roster: ['kafka'] }), stageTeams: { '1': 9, '2': 'x', '3': 0 }, teamNames: [5, 'ok'] }
  const p = normalizePlan(raw, fx.period)!
  expect([p.stageTeams['1'], p.stageTeams['2'], p.stageTeams['3']]).toEqual([null, null, 0])
  expect(teamName(p, 0)).toBe('Team 1')
  expect(teamName(p, 1)).toBe('ok')
})
test('an old saved plan converts each stage copy to its best-matching team; tie or no overlap opens empty', () => {
  const ids = fxIds(16)
  const saved = withSlots(fxPlan({ roster: ids }), {
    '1': [ids[12], ids[13], ids[14], ids[4]], '2': [ids[0], ids[1], ids[4], ids[5]], '3': ['zz1'],
  })
  const raw = { ...JSON.parse(JSON.stringify(saved)), stageTeams: undefined, gaps: { '0:1': [{ stageId: '1', slot: 0 }] } }
  const p = normalizePlan(raw, fx.period)!
  expect(p.stageTeams['1']).toBe(3)
  expect(p.slots['1']).toEqual(ids.slice(12, 16))
  expect([p.stageTeams['2'], p.stageTeams['3']]).toEqual([null, null])
  expect(p.slots['3']).toEqual([null, null, null, null])
  expect('gaps' in p).toBe(false)
})

// robin is a trial character in the fixture period.
const reduceOwn = (p: Plan, a: PlanAction) => planReducer({ period: fx.period, catalog: fx.catalog, owned: new Set([...owned, 'robin']) })(p, a)
test('addToTeam asOwn adds your own copy of a trial character; removing it forgets that', () => {
  const p = reduceOwn(fxPlan(), { type: 'addToTeam', charId: 'robin', asOwn: true })
  expect(p.roster).toEqual(['robin'])
  expect(p.ownTrials).toEqual(['robin'])
  const out = reduceOwn(p, { type: 'toggleRoster', charId: 'robin' })
  expect(out.roster).toEqual([])
  expect(out.ownTrials).toBeUndefined()
})
test('a trial character added normally is the trial version', () => {
  const p = reduce(fxPlan(), { type: 'addToTeam', charId: 'robin' })
  expect(p.roster).toEqual(['robin'])
  expect(p.ownTrials).toBeUndefined()
})
test('swapIntoTeam asOwn brings in your own copy', () => {
  const r = reduceOwn(fxPlan({ roster: ['kafka'] }), { type: 'swapIntoTeam', charId: 'robin', team: 0, spot: 0, asOwn: true })
  expect(r.teams[0][0]).toBe('robin')
  expect(r.ownTrials).toEqual(['robin'])
})
test('own copy of a trial character must be owned', () => {
  const p = fxPlan()
  expect(planReducer({ period: fx.period, catalog: fx.catalog, owned: new Set() })(p, { type: 'addToTeam', charId: 'robin', asOwn: true })).toBe(p)
  expect(canAddToTeam(p, fx.period, fx.catalog, new Set(), 'robin', undefined, true)).toEqual({ ok: false, reason: 'Not owned' })
})
test('ownTrials survive a reload, keeping only trial characters in the roster', () => {
  const raw = { ...fxPlan({ roster: ['robin', 'kafka'] }), ownTrials: ['robin', 'kafka', 'ff', 5] }
  expect(normalizePlan(JSON.parse(JSON.stringify(raw)), fx.period)!.ownTrials).toEqual(['robin'])
})
