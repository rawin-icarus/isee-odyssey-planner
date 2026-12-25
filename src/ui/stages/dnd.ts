import type { Catalog } from '../../data/types'
import { teamName, type Plan } from '../../plan/plan'
import type { SlotRef } from '../../rules/stages'
import type { DragNames } from '../dragAnnouncements'

export const slotId = (ref: SlotRef) => `slot:${ref.stageId}:${ref.slot}`
export const POOL_DROP = 'pool'

/** Dragging a whole team by its handle. */
export type TeamDrag = { team: string }
export const teamDragId = (stageId: string) => `team:${stageId}`
/** Dragging a whole team from the pool by its grip. */
export type PoolTeamDrag = { poolTeam: number }
export const poolTeamDragId = (team: number) => `pool-team:${team}`
/** Dragging one character from its place on a stage, to trade it with another stage. */
export type CharDrag = { char: SlotRef }
export const charDragId = (ref: SlotRef) => `char:${ref.stageId}:${ref.slot}`
/** Dragging one of the extras from the pool onto a place in a stage. */
export type ExtraDrag = { extra: string }
export const extraDragId = (charId: string) => `extra:${charId}`
export const stageDropId = (stageId: string) => `stage-drop:${stageId}`

/** The stage a drop landed on: a slot or the card itself. */
export function stageOfDrop(id: string): string | null {
  const slot = parseSlotId(id)
  if (slot) return slot.stageId
  const m = /^stage-drop:(.+)$/.exec(id)
  return m ? m[1] : null
}

export function parseSlotId(id: string): SlotRef | null {
  const m = /^slot:(.+):(\d+)$/.exec(id)
  return m ? { stageId: m[1], slot: Number(m[2]) } : null
}

export const stageDragNames = (plan: Plan, catalog: Catalog): DragNames => {
  const charAt = ({ stageId, slot }: SlotRef) => {
    const id = plan.slots[stageId]?.[slot]
    return id ? catalog.get(id)?.name ?? id : 'empty'
  }
  return {
    what: active => {
      const d = active.data.current as TeamDrag | PoolTeamDrag | CharDrag | ExtraDrag
      if ('extra' in d) return catalog.get(d.extra)?.name ?? d.extra
      if ('char' in d) return `${charAt(d.char)} from stage ${d.char.stageId}`
      return 'poolTeam' in d ? teamName(plan, d.poolTeam) : `stage ${d.team}'s team`
    },
    where: (over, active) => {
      const slot = parseSlotId(String(over.id))
      // A single character lands on a place; a whole team lands on the stage.
      if (slot && ('char' in active.data.current! || 'extra' in active.data.current!)) return `stage ${slot.stageId} slot ${slot.slot + 1}, ${charAt(slot)}`
      const stageId = stageOfDrop(String(over.id))
      if (!stageId) return 'the team list'
      const team = plan.stageTeams[stageId]
      return `stage ${stageId}, ${team == null ? 'empty' : teamName(plan, team)}`
    },
  }
}
