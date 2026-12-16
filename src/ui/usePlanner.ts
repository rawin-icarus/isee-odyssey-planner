import { useCallback, useEffect, useMemo, useState } from 'react'
import { catalog as defaultCatalog } from '../data/catalog'
import { periods as defaultPeriods, pickDefaultPeriod } from '../data/periods'
import type { Catalog, Period } from '../data/types'
import { planReducer, type Plan, type PlanAction } from '../plan/plan'
import { readShareHash } from '../plan/share'
import { loadOwned, loadPlan, ownedSet, saveOwned, savePlan, type OwnedMap } from '../plan/storage'
import { findProblems } from '../rules/problems'
import { useToast } from './Toast'

const todayIso = () => new Date().toISOString().slice(0, 10)

function clearHash() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
}

export function usePlanner(periods: Period[] = defaultPeriods, catalog: Catalog = defaultCatalog) {
  const toast = useToast()
  // Read the share link once, on first render.
  const [initialShare] = useState(() => readShareHash(location.hash, periods))
  const [periodId, setPeriodIdState] = useState(() =>
    initialShare.status === 'ok' ? initialShare.plan.periodId : pickDefaultPeriod(periods, todayIso()).id)
  const period = periods.find(p => p.id === periodId) ?? periods[0]
  const [owned, setOwnedState] = useState<OwnedMap | null>(() => loadOwned())
  const [ownPlan, setOwnPlan] = useState<Plan>(() => loadPlan(period))
  const [shared, setShared] = useState<Plan | null>(() => (initialShare.status === 'ok' ? initialShare.plan : null))

  useEffect(() => {
    if (initialShare.status === 'broken') toast('This share link is broken or from a newer version.')
    if (initialShare.status === 'unknownPeriod') toast("This plan is for a period this site doesn't have.")
    if (initialShare.status === 'broken' || initialShare.status === 'unknownPeriod') clearHash()
  }, [initialShare, toast])

  const owned$ = useMemo(() => ownedSet(owned), [owned])
  const plan = shared ?? ownPlan
  const reducer = useMemo(() => planReducer({ period, catalog, owned: owned$ }), [period, catalog, owned$])

  const dispatch = useCallback((a: PlanAction) => {
    if (shared) setShared(p => (p ? reducer(p, a) : p))
    else setOwnPlan(p => {
      const next = reducer(p, a)
      if (next !== p) savePlan(next)
      return next
    })
  }, [reducer, shared])

  const setPeriodId = useCallback((id: string) => {
    const p = periods.find(x => x.id === id)
    if (!p) return
    setShared(null)
    clearHash()
    setPeriodIdState(id)
    setOwnPlan(loadPlan(p))
  }, [periods])

  const setOwned = useCallback((o: OwnedMap) => { saveOwned(o); setOwnedState(o) }, [])

  const saveShared = useCallback(() => {
    if (!shared) return
    savePlan(shared)
    setOwnPlan(shared)
    setShared(null)
    clearHash()
  }, [shared])
  const leaveShared = useCallback(() => { setShared(null); clearHash() }, [])

  const problems = useMemo(
    () => findProblems(plan, period, catalog, shared ? owned$ : undefined),
    [plan, period, catalog, shared, owned$])

  return {
    period, periods, setPeriodId, catalog,
    owned, ownedIds: owned$, setOwned,
    plan, ownPlan, dispatch,
    viewing: (shared ? 'shared' : 'own') as 'own' | 'shared', saveShared, leaveShared,
    problems, toast,
  }
}

export type Planner = ReturnType<typeof usePlanner>
