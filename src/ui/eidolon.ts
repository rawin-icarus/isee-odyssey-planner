import type { Plan } from '../plan/plan'
import type { OwnedMap } from '../plan/storage'

/** Eidolon to show on a portrait: the friend pick uses the friend's E level, everyone else uses yours. */
export function eidolonFor(plan: Plan, owned: OwnedMap, id: string): number | null | undefined {
  return plan.friend === id ? (plan.friendE ?? undefined) : owned[id]
}

/** Show the trial "T" only for trial characters the player does not own (an owned one is just theirs). */
export function showTrial(period: { trials: string[] }, owned: OwnedMap, id: string): boolean {
  return period.trials.includes(id) && !(id in owned)
}
