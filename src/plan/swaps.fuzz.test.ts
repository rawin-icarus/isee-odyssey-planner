import { fx, fxIds, fxPlan, withStages } from '../test/fixtures'
import { canSwapSlots, normalizePlan, planReducer, type Plan, type PlanAction } from './plan'
import { timesUsed } from '../rules/stages'
import { decodePlan, encodePlan } from './share'

/** Small repeatable random numbers, so a failure can be replayed. */
const rng = (seed: number) => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }

test('random edits never double a character, leave a stale swap, or lose anything on save and share', () => {
  const ids = [...fxIds(30), 'kafka', 'ff']
  const reduce = planReducer({ period: fx.period, catalog: fx.catalog, owned: new Set(ids) })
  const stages = Object.keys(fxPlan().slots)
  let trades = 0
  for (let seed = 1; seed <= 60; seed++) {
    const rand = rng(seed * 7919)
    const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)]
    const n = (k: number) => Math.floor(rand() * k)
    const ref = () => ({ stageId: pick(stages), slot: n(4) })
    let p: Plan = withStages(fxPlan({ roster: fxIds(21) }), Object.fromEntries(stages.slice(0, 11).map((s, i) => [s, i % 6])))
    for (let step = 0; step < 80; step++) {
      const a = pick<() => PlanAction>([
        ...Array(8).fill(() => ({ type: 'swapSlots', from: ref(), to: ref() })),
        () => ({ type: 'toggleRoster', charId: pick(ids) }),
        () => ({ type: 'moveTeamSpot', from: { team: n(6), spot: n(4) }, to: { team: n(6), spot: n(4) } }),
        () => ({ type: 'swapIntoTeam', charId: pick(ids), team: n(6), spot: n(4) }),
        () => ({ type: 'placeTeam', team: n(6), stageId: pick(stages) }),
        () => ({ type: 'moveTeam', from: pick(stages), to: pick(stages) }),
        () => ({ type: 'swapTeams', from: pick(stages), to: pick(stages) }),
        () => ({ type: 'resetStage', stageId: pick(stages) }),
        () => ({ type: 'clearStage', stageId: pick(stages) }),
        () => ({ type: 'setFriend', charId: pick([null, ...ids]) }),
      ])()
      const before = p
      p = reduce(p, a)
      if (a.type === 'swapSlots' && p !== before) {
        trades++
        expect(canSwapSlots(before, a.from, a.to, fx.catalog).ok).toBe(true)
        expect(p.teams).toEqual(before.teams)
        for (const s of stages) if (s !== a.from.stageId && s !== a.to.stageId) expect(p.slots[s]).toEqual(before.slots[s])
        if (![a.from, a.to].some(r => r.stageId.startsWith('7'))) for (const id of ids) expect(timesUsed(p, fx.period, id)).toBe(timesUsed(before, fx.period, id))
      }
      for (const s of stages) {
        const line = p.slots[s].filter(Boolean)
        expect(new Set(line).size).toBe(line.length)
        const t = p.stageTeams[s]
        const team = t === null ? [null, null, null, null] : p.teams[t]
        expect(p.slots[s].filter((id, i) => id !== team[i]).length).toBe(p.stageSwaps?.[s]?.length ?? 0)
        for (const w of p.stageSwaps?.[s] ?? []) if (w.in) expect(team).not.toContain(w.in)
        for (const id of line) expect(p.teams.flat()).toContain(id)
      }
    }
    expect(normalizePlan(JSON.parse(JSON.stringify(p)), fx.period)!.slots).toEqual(p.slots)
    expect(decodePlan(encodePlan(p, null), [fx.period])!.slots).toEqual(p.slots)
  }
  expect(trades).toBeGreaterThan(500)
}, 30_000) // about 3s alone, but over the default 5s when the whole suite runs at once
