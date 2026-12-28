import type { Catalog, Character, Period, Stage } from '../data/types'
import type { ConeMap } from '../plan/cones'
import { teamName, teamNote, type Plan } from '../plan/plan'
import type { OwnedMap } from '../plan/storage'
import { teamsIn } from '../rules/roster'
import { coneLabel } from './ConeBadge'
import { coneFor, eidolonFor, showTrial } from './eidolon'

/** The Overview card as plain text. Teams come first, so it is useful before any stage is filled. */
export function planText({ plan, period, catalog, owned, cones, stages, extras, bench }: {
  plan: Plan; period: Period; catalog: Catalog; owned: OwnedMap; cones: ConeMap; stages: Stage[]; extras: string[]; bench: Character[]
}): string {
  const name = (id: string) => catalog.get(id)?.name ?? id
  const full = (id: string) => {
    const e = eidolonFor(plan, owned, id, period)
    const info = [
      plan.friend === id ? 'friend' : showTrial(period, owned, id, plan) && 'trial',
      e != null && `E${e}`,
      coneLabel(coneFor(plan, owned, cones, id, period)),
    ].filter(Boolean)
    return name(id) + (info.length ? ` (${info.join(', ')})` : '')
  }
  const filled = (ids: (string | null)[]) => ids.filter((id): id is string => !!id)
  const note = (text: string | undefined) => (text?.trim() ? [`  Note: ${text.trim()}`] : [])

  const teams = plan.teams.slice(0, teamsIn(plan, period)).flatMap((team, t) => {
    const ids = filled(team)
    return ids.length ? [`${teamName(plan, t)}: ${ids.map(full).join(', ')}`, ...note(teamNote(plan, t))] : []
  })
  const route = stages.flatMap(s => {
    const weak = s.enemy?.weaknesses?.length && `${period.enemyStatsUnconfirmed ? 'usually weak' : 'weak'} to ${s.enemy.weaknesses.join(', ')}`
    const info = [s.type !== 'normal' && s.type, weak].filter(Boolean).join(', ')
    const t = plan.stageTeams[s.id]
    const edited = plan.stageSwaps?.[s.id]?.length ? `, edited (${filled(plan.slots[s.id] ?? []).map(name).join(', ')})` : ''
    return [`${s.id}. ${s.enemy?.name ?? 'Normal wave'}${info && ` (${info})`}: ${t == null ? 'no team' : teamName(plan, t) + edited}`, ...note(plan.notes[s.id])]
  })
  return [
    `Isee's Odyssey: ${period.name}${period.status === 'custom' ? '' : ` (${period.status})`}`,
    `Banned: ${[...period.bannedElements, ...period.bannedPaths].join(', ') || 'none'}`,
    '', 'TEAMS', ...(teams.length ? teams : ['none yet']),
    '', 'STAGES', ...route,
    ...(extras.length ? ['', `EXTRAS: ${extras.map(full).join(', ')}`] : []),
    ...(bench.length ? ['', `BENCH: ${bench.map(c => full(c.id)).join(', ')}`] : []),
  ].join('\n')
}
