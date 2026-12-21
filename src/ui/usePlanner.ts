import { useCallback, useEffect, useMemo, useState } from 'react'
import { catalog as defaultCatalog } from '../data/catalog'
import { periods as defaultPeriods, pickDefaultPeriod } from '../data/periods'
import type { Catalog, Period } from '../data/types'
import { planReducer, type Plan, type PlanAction } from '../plan/plan'
import { CUSTOM_ID, bansOf, withBans } from '../plan/bans'
import { ALIASES, migrateAliases } from '../plan/aliases'
import { readShareHash } from '../plan/share'
import { withTrailblazers } from '../data/trailblazer'
import { loadCustomPlan, loadOwned, loadPlan, ownedSet, saveOwned, savePlan, type OwnedMap } from '../plan/storage'
import { withPreview } from '../data/preview'
import { findProblems } from '../rules/problems'
import { useToast } from './Toast'

const todayIso = () => new Date().toISOString().slice(0, 10)

export function clearHash() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
}

/** A saved plan (your real one unless given) with temporary preview ids swapped for real ones (and saved back). */
function loadOwnPlan(period: Period, owned: OwnedMap | null, aliases: Record<string, string>, saved: Plan = loadPlan(period)) {
  const m = migrateAliases(saved, owned, aliases)
  if (m.changed) {
    savePlan(m.plan)
    if (m.owned) saveOwned(m.owned)
  }
  return m
}

export function usePlanner(periods: Period[] = defaultPeriods, catalog: Catalog = defaultCatalog, aliases: Record<string, string> = ALIASES) {
  const toast = useToast()
  // Read the share link once, on first render.
  const [initialShare] = useState(() => readShareHash(location.hash, periods))
  const [periodId, setPeriodIdState] = useState(() =>
    initialShare.status === 'ok' ? initialShare.plan.periodId : pickDefaultPeriod(periods, todayIso()).id)
  const basePeriod = periods.find(p => p.id === periodId) ?? periods[0]
  const [boot] = useState(() => {
    const own = loadOwnPlan(basePeriod, loadOwned(), aliases)
    const link = initialShare.status === 'ok' ? migrateAliases(initialShare.plan, initialShare.owned, aliases) : null
    return { own, link, linkHasBox: initialShare.status === 'ok' && initialShare.owned !== null }
  })
  const [owned, setOwnedState] = useState<OwnedMap | null>(boot.own.owned)
  const [ownPlan, setOwnPlan] = useState<Plan>(boot.own.plan)
  const [shared, setShared] = useState<Plan | null>(boot.link?.plan ?? null)
  // The sharer's box (owned + Eidolons). Only in memory: your own box is never touched.
  const [theirBox, setTheirBox] = useState<OwnedMap | null>(boot.linkHasBox ? boot.link!.owned : null)

  useEffect(() => {
    if (initialShare.status === 'broken') toast('This share link is broken or from a newer version.')
    if (initialShare.status === 'unknownPeriod') toast("This plan is for a period this site doesn't have.")
    if (initialShare.status === 'missing') toast("This short link has expired or doesn't exist.")
    if (initialShare.status === 'broken' || initialShare.status === 'unknownPeriod' || initialShare.status === 'missing') clearHash()
  }, [initialShare, toast])

  const box = shared && theirBox ? theirBox : owned
  // Preview characters are added here, never stored: everyone can plan with them until their patch.
  const owned$ = useMemo(() => withTrailblazers(withPreview(ownedSet(box), catalog), catalog), [box, catalog])
  const plan = shared ?? ownPlan
  // A custom plan brings its own bans: everything below reads them from the period as usual.
  const period = useMemo(() => withBans(basePeriod, plan.bans), [basePeriod, plan.bans])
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
    const custom = id === CUSTOM_ID
    const p = custom ? basePeriod : periods.find(x => x.id === id)
    if (!p) return
    setShared(null)
    setTheirBox(null)
    clearHash()
    setPeriodIdState(p.id)
    const savedCustom = custom ? loadCustomPlan(p) : null
    const m = loadOwnPlan(p, owned, aliases, savedCustom ?? undefined)
    if (m.owned !== owned) setOwnedState(m.owned)
    // First time: a copy of the real plan. It is saved on the first change, so until then it keeps following the real one.
    setOwnPlan(custom && !savedCustom ? { ...m.plan, bans: bansOf(p) } : m.plan)
  }, [periods, basePeriod, owned, aliases])

  /** Custom bans only: takes the real plan's teams, stages and notes again and keeps the custom bans. */
  const copyFromBase = useCallback(() => {
    if (shared || !ownPlan.bans) return
    dispatch({ type: 'replace', plan: { ...loadOwnPlan(basePeriod, owned, aliases).plan, bans: ownPlan.bans } })
  }, [shared, ownPlan.bans, dispatch, basePeriod, owned, aliases])

  const setOwned = useCallback((o: OwnedMap) => { saveOwned(o); setOwnedState(o) }, [])

  const saveShared = useCallback(() => {
    if (!shared) return
    savePlan(shared)
    setOwnPlan(shared)
    setShared(null)
    setTheirBox(null)
    clearHash()
  }, [shared])
  const leaveShared = useCallback(() => { setShared(null); setTheirBox(null); clearHash() }, [])

  // A shared custom plan replaces your custom plan, never the real one: ask about the right one.
  const saveReplaces = useMemo(
    () => !!shared && ((shared.bans ? loadCustomPlan(basePeriod) : ownPlan)?.roster.length ?? 0) > 0,
    [shared, basePeriod, ownPlan])

  const problems = useMemo(
    () => findProblems(plan, period, catalog, owned$),
    [plan, period, catalog, owned$])

  return {
    /** The period the plan is checked against: the real one, or with custom bans swapped in. */
    period, basePeriod, periods, setPeriodId, copyFromBase, catalog,
    /** The box the plan is checked against: the sharer's while viewing their link, else yours. */
    owned: box, ownedIds: owned$,
    /** Always your own box (My characters edits this one). */
    myOwned: owned, setOwned,
    sharedHasBox: !!(shared && theirBox),
    plan, ownPlan, dispatch,
    viewing: (shared ? 'shared' : 'own') as 'own' | 'shared', saveShared, saveReplaces, leaveShared,
    problems, toast,
  }
}

export type Planner = ReturnType<typeof usePlanner>
