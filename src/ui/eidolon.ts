import type { Plan } from '../plan/plan'
import type { OwnedMap } from '../plan/storage'

/** Is this the trial version? In the roster it's the trial version unless picked as your own copy; elsewhere, unless you own it. */
export function showTrial(period: { trials: string[] }, owned: OwnedMap, id: string, plan?: Plan): boolean {
  if (!period.trials.includes(id)) return false
  if (plan?.roster.includes(id)) return !plan.ownTrials?.includes(id)
  return !(id in owned)
}

/** Eidolon to show on a portrait: the friend's E level, none for a trial version, otherwise yours. */
export function eidolonFor(plan: Plan, owned: OwnedMap, id: string, period?: { trials: string[] }): number | null | undefined {
  if (plan.friend === id) return plan.friendE ?? undefined
  if (period && showTrial(period, owned, id, plan)) return undefined
  return owned[id]
}
