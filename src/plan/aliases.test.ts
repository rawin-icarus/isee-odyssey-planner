import { fx } from '../test/fixtures'
import { emptyPlan, type Plan } from './plan'
import { migrateAliases } from './aliases'

const A = { 'pre-x': 'x1' }

function planWith(teams: (string | null)[][], extra: Partial<Plan> = {}): Plan {
  const base = emptyPlan(fx.period)
  const full = base.teams.map((box, t) => box.map((_, i) => teams[t]?.[i] ?? null))
  return { ...base, teams: full, roster: full.flat().filter((x): x is string => !!x && x !== extra.friend), ...extra }
}

test('no matching alias: nothing changes, same objects back', () => {
  const plan = planWith([['kafka']])
  const owned = { kafka: 1 }
  const r = migrateAliases(plan, owned, A)
  expect(r.changed).toBe(false)
  expect(r.plan).toBe(plan)
  expect(r.owned).toBe(owned)
})

test('swaps the id in teams, roster and stage slots, and adds the team member to owned', () => {
  const plan = { ...planWith([['pre-x', 'kafka']]), stageTeams: { ...emptyPlan(fx.period).stageTeams, '1': 0 } }
  const r = migrateAliases(plan, { kafka: 2 }, A)
  expect(r.changed).toBe(true)
  expect(r.plan.teams[0].slice(0, 2)).toEqual(['x1', 'kafka'])
  expect(r.plan.roster).toContain('x1')
  expect(r.plan.roster).not.toContain('pre-x')
  expect(r.plan.slots['1'].slice(0, 2)).toEqual(['x1', 'kafka'])
  expect(r.owned).toEqual({ kafka: 2, x1: null })
})

test('an owned key is renamed and keeps its Eidolon', () => {
  const r = migrateAliases(planWith([]), { 'pre-x': 3 }, A)
  expect(r.owned).toEqual({ x1: 3 })
})

test('null owned becomes a list only when someone is added', () => {
  expect(migrateAliases(planWith([['pre-x']]), null, A).owned).toEqual({ x1: null })
})

test('the friend pick is swapped but never added to owned', () => {
  const r = migrateAliases(planWith([['pre-x']], { friend: 'pre-x' }), {}, A)
  expect(r.plan.friend).toBe('x1')
  expect(r.plan.teams[0][0]).toBe('x1')
  expect(r.owned).toEqual({})
})

test('if the real id is already in a team, the old copy is emptied', () => {
  const r = migrateAliases(planWith([['x1'], ['pre-x']]), {}, A)
  expect(r.plan.teams.flat().filter(id => id === 'x1')).toHaveLength(1)
  expect(r.plan.teams[1][0]).toBeNull()
})

test('temporary ids in the custom Trial, Fortune and Fairwind lists are swapped, without repeats', () => {
  const plan = planWith([], { bans: { elements: [], paths: [] }, specials: { trials: ['pre-x'], fortune: ['x1', 'pre-x', 'kafka'] } })
  const r = migrateAliases(plan, {}, A)
  expect(r.changed).toBe(true)
  expect(r.plan.specials).toEqual({ trials: ['x1'], fortune: ['x1', 'kafka'] })
  expect(r.owned).toEqual({})
})

test('a trial version in a team is borrowed, so it is not added to owned; your own copy is', () => {
  const extra = { bans: { elements: [], paths: [] }, specials: { trials: ['pre-x'] } }
  expect(migrateAliases(planWith([['pre-x']], extra), {}, A).owned).toEqual({})
  expect(migrateAliases(planWith([['pre-x']], { ...extra, ownTrials: ['pre-x'] }), {}, A).owned).toEqual({ x1: null })
})
