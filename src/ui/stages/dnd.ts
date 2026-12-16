import type { SlotRef } from '../../rules/stages'

export const poolDragId = (charId: string) => `pool:${charId}`
export const slotId = (ref: SlotRef) => `slot:${ref.stageId}:${ref.slot}`
export const POOL_DROP = 'pool'

export type DragData = { charId: string; from?: SlotRef }

export function parseSlotId(id: string): SlotRef | null {
  const m = /^slot:(.+):(\d+)$/.exec(id)
  return m ? { stageId: m[1], slot: Number(m[2]) } : null
}
