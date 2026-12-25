import type { DifficultyLayout } from '../data/types'

/** Team boxes: each box is a list of spots, null = empty. */
export type Teams = (string | null)[][]
export interface SpotRef { team: number; spot: number }
export interface TeamShape { count: number; size: number }
/** Extras (optional, 8 characters in D4) are this many more boxes after the teams. A plan that has them has extras on. */
export const EXTRA_BOXES = 2

/** Team size = the stage slot count; boxes = enough to hold the whole roster (6 × 4 for D4). */
export function teamShape(layout: DifficultyLayout): TeamShape {
  const size = Math.max(1, ...layout.stages.map(s => s.slots))
  return { count: Math.ceil(layout.roster / size), size }
}

export const emptyTeams = ({ count, size }: TeamShape): Teams =>
  Array.from({ length: count }, () => Array<string | null>(size).fill(null))

/**
 * Puts each id not already present into the first empty spot of `start` (default: empty boxes).
 * When every box is full, extra boxes are added, so nobody is ever dropped.
 */
export function packTeams(ids: string[], shape: TeamShape, start: Teams = emptyTeams(shape)): Teams {
  const teams = start.map(t => [...t])
  for (const id of ids) {
    if (!id || teams.some(t => t.includes(id))) continue
    let at = firstEmpty(teams)
    if (!at) {
      teams.push(Array<string | null>(shape.size).fill(null))
      at = { team: teams.length - 1, spot: 0 }
    }
    teams[at.team][at.spot] = id
  }
  return teams
}

/** Everyone in a team, in team order, without the friend (who lives in plan.friend). */
export const rosterFromTeams = (teams: Teams, friend: string | null): string[] =>
  teams.flat().filter((id): id is string => !!id && id !== friend)

export function teamOf(teams: Teams, charId: string): SpotRef | null {
  for (let team = 0; team < teams.length; team++) {
    const spot = teams[team].indexOf(charId)
    if (spot !== -1) return { team, spot }
  }
  return null
}

/** First empty spot in `team` if given, else in the first box with room. */
export function firstEmpty(teams: Teams, team?: number): SpotRef | null {
  const range = team === undefined ? teams.map((_, i) => i) : [team]
  for (const t of range) {
    const spot = teams[t]?.indexOf(null) ?? -1
    if (spot !== -1) return { team: t, spot }
  }
  return null
}
