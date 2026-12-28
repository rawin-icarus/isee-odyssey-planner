import type { Catalog } from '../data/types'
import { useReducer, type ReactNode } from 'react'
import { planReducer, type Plan, type PlanAction } from '../plan/plan'
import type { OwnedMap } from '../plan/storage'
import { findProblems, type Problem } from '../rules/problems'
import { ToastProvider } from '../ui/Toast'
import { fx, fxPlan } from './fixtures'

export interface HarnessApi { plan: Plan; dispatch: (a: PlanAction) => void; owned: OwnedMap; ownedIds: Set<string>; problems: Problem[] }

/** Renders children with a live plan reducer over the fixture period, inside a ToastProvider. */
export function Harness({ initial = fxPlan(), owned = {}, catalog = fx.catalog, children }:
  { initial?: Plan; owned?: OwnedMap; catalog?: Catalog; children: (api: HarnessApi) => ReactNode }) {
  const ownedIds = new Set(Object.keys(owned))
  const [plan, dispatch] = useReducer(planReducer({ period: fx.period, catalog, owned: ownedIds }), initial)
  return <ToastProvider>{children({ plan, dispatch, owned, ownedIds, problems: findProblems(plan, fx.period, catalog) })}</ToastProvider>
}

export const ownedOf = (ids: string[]): OwnedMap => Object.fromEntries(ids.map(id => [id, null]))
