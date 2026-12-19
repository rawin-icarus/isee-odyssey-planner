import type { SlotRef } from '../../rules/stages'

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
