import type { Catalog, Period } from '../../data/types'
import { boxName, type Plan, type PlanAction } from '../../plan/plan'
import { teamsIn } from '../../rules/roster'
import type { SpotRef } from '../../rules/teams'
import type { DragNames } from '../dragAnnouncements'

export const gridDragId = (charId: string, asOwn = false) => `grid:${asOwn ? 'own:' : ''}${charId}`
export const spotId = (ref: SpotRef) => `spot:${ref.team}:${ref.spot}`
export const ROSTER_GRID_DROP = 'roster-grid'

/** Dragging a character from the grid (no fromSpot) or out of a team spot. */
export type RosterDrag = { charId: string; fromSpot?: SpotRef; asOwn?: boolean }

export function parseSpotId(id: string): SpotRef | null {
  const m = /^spot:(\d+):(\d+)$/.exec(id)
  return m ? { team: Number(m[1]), spot: Number(m[2]) } : null
}

/** 'Team 2 spot 3', or 'Extras spot 5': the extras' boxes count as one row. */
export function spotName(plan: Plan, period: Period, { team, spot }: SpotRef): string {
  const before = Math.max(0, team - teamsIn(plan, period)) * plan.teams[0].length
  return `${boxName(plan, period, team)} spot ${before + spot + 1}`
}

export const rosterDragNames = (plan: Plan, catalog: Catalog, period: Period) => {
  const nameOf = (id: string) => catalog.get(id)?.name ?? id
  return {
    what: active => nameOf((active.data.current as RosterDrag).charId),
    where: over => {
      const at = parseSpotId(String(over.id))
      if (!at) return 'your characters'
      const id = plan.teams[at.team]?.[at.spot]
      return `${spotName(plan, period, at)}, ${id ? nameOf(id) : 'empty'}`
    },
  } satisfies DragNames
}

/** Grid → spot adds (swapping out whoever is there), spot → spot moves or swaps, spot → grid removes. Anything else does nothing. */
export function rosterDropAction(data: RosterDrag, overId: string): PlanAction | null {
  const to = parseSpotId(overId)
  if (to) return data.fromSpot ? { type: 'moveTeamSpot', from: data.fromSpot, to } : { type: 'swapIntoTeam', charId: data.charId, team: to.team, spot: to.spot, ...(data.asOwn ? { asOwn: true } : {}) }
  if (overId === ROSTER_GRID_DROP && data.fromSpot) return { type: 'toggleRoster', charId: data.charId }
  return null
}
