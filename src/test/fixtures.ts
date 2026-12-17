import type { Catalog, Character, Element, Path, Period, Stage } from '../data/types'
import { deriveSlots, type Plan } from '../plan/plan'
import { packTeams } from '../rules/teams'

const ch = (id: string, element: Element, path: Path, rarity: 4 | 5 = 5): Character =>
  ({ id, name: `${id}-name`, rarity, element, path, icon: `/icons/characters/${id}.png` })

const filler = Array.from({ length: 30 }, (_, i) => ch(`c${String(i + 1).padStart(2, '0')}`, 'Ice', 'Harmony', 4))

const chars: Character[] = [
  ch('kafka', 'Lightning', 'Nihility'),
  ch('danheng', 'Imaginary', 'Destruction'),
  ch('topaz', 'Fire', 'The Hunt'),
  ch('sw999', 'Imaginary', 'Elation'),
  ch('robin', 'Physical', 'Harmony'),
  ch('ff', 'Fire', 'Destruction'),
  ...filler,
]

const stageIds = ['1', '2', '3', '4', '5', '6', '7A', '7B', '8', '9', '10', '11', '12']
const stages: Stage[] = stageIds.map(id => ({
  id,
  type: ['10', '11', '12'].includes(id) ? 'boss' : ['3', '5', '7A', '7B', '8', '9'].includes(id) ? 'elite' : 'normal',
  slots: 4,
  ...(id.startsWith('7') ? { routeGroup: '7' } : {}),
}))

const period: Period = {
  id: 'fx', name: 'Fixture Period', status: 'preview', start: null, end: null,
  bannedElements: ['Imaginary'], bannedPaths: ['The Hunt'],
  trials: ['robin'], fortune: ['ff'], fairwind: ['sw999'],
  rules: { trialsCountTowardRoster: true, friendCountsTowardRoster: true, friendObeysRules: true },
  difficulties: { '4': { roster: 24, maxUses: 2, stages } },
}

export const fx = { catalog: new Map(chars.map(c => [c.id, c])) as Catalog, period, chars }

/** First n filler ids: c01, c02, … */
export const fxIds = (n: number) => filler.slice(0, n).map(c => c.id)

export function fxPlan(over: Partial<Plan> = {}): Plan {
  const slots: Plan['slots'] = Object.fromEntries(stageIds.map(id => [id, [null, null, null, null]]))
  const teams = over.teams ?? packTeams([...(over.roster ?? []), ...(over.friend ? [over.friend] : [])], { count: 6, size: 4 })
  const stageTeams = { ...Object.fromEntries(stageIds.map(id => [id, null])), ...over.stageTeams }
  return { v: 1, periodId: 'fx', difficulty: '4', roster: [], friend: null, slots, route: { '7': '7A' }, notes: {}, ...over, teams, stageTeams }
}

/** Return a copy of plan with stages pointing at teams: { '1': 0 } puts Team 1 on stage 1. Slots are derived. */
export function withStages(plan: Plan, map: Record<string, number>): Plan {
  const next = { ...plan, stageTeams: { ...plan.stageTeams, ...map } }
  return { ...next, slots: deriveSlots(next) }
}

/** Legacy (pre-v3) stage copies, for load tests only. Return a copy of plan with slots filled: { '1': ['kafka', null, ...] } merged over the empty slots. */
export function withSlots(plan: Plan, fill: Record<string, (string | null)[]>): Plan {
  const slots = { ...plan.slots }
  for (const [id, arr] of Object.entries(fill)) slots[id] = [...arr, null, null, null, null].slice(0, 4)
  return { ...plan, slots }
}
