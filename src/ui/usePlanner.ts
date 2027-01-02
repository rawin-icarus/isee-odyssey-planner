import { useCallback, useEffect, useMemo, useState } from 'react'
import { catalog as defaultCatalog } from '../data/catalog'
import { gameDay, periods as defaultPeriods, pickDefaultPeriod } from '../data/periods'
import type { Catalog, Period } from '../data/types'
import { planReducer, type Plan, type PlanAction } from '../plan/plan'
import { CUSTOM_ID, bansOf, withBans } from '../plan/bans'
import { SPECIAL_KINDS } from '../plan/specials'
import { renameCones, withCone, type Cone, type ConeMap } from '../plan/cones'
import { ALIASES, aliasesFor, migrateAliases, type Aliases } from '../plan/aliases'
import { readShareHash } from '../plan/share'
import { withAllPaths } from '../data/multiPath'
import { loadCones, loadCustomPlan, loadExtrasOff, loadOwned, loadPlan, ownedSet, rememberEidolon, saveCones, saveExtrasOff, saveOwned, savePlan, type OwnedMap } from '../plan/storage'
import { withPreview } from '../data/preview'
import { findProblems } from '../rules/problems'
import { useToast } from './Toast'

export function clearHash() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
}

/** Your own plans open with the extras row, unless you removed it. */
const showExtras = (plan: Plan, period: Period): Plan =>
  (loadExtrasOff() ? plan : planReducer({ period, catalog: defaultCatalog, owned: new Set() })(plan, { type: 'setExtras', on: true }))

/** A saved plan (your real one unless given) with temporary preview ids swapped for real ones (and saved back). */
function loadOwnPlan(period: Period, owned: OwnedMap | null, catalog: Catalog, aliases: Aliases, saved: Plan = loadPlan(period)) {
  const m = migrateAliases(saved, owned, aliasesFor(owned, catalog, aliases))
  if (m.changed) {
    savePlan(m.plan)
    if (m.owned) saveOwned(m.owned)
  }
  return { ...m, plan: showExtras(m.plan, period) }
}

/** Your saved plan for a period: the real one, or its Custom one (until that is saved, a copy that follows the real one). */
function openOwnPlan(period: Period, custom: boolean, owned: OwnedMap | null, catalog: Catalog, aliases: Aliases) {
  const savedCustom = custom ? loadCustomPlan(period) : null
  const m = loadOwnPlan(period, owned, catalog, aliases, savedCustom ?? undefined)
  return { owned: m.owned, plan: custom && !savedCustom ? { ...m.plan, bans: bansOf(period) } : m.plan }
}

export function usePlanner(periods: Period[] = defaultPeriods, catalog: Catalog = defaultCatalog, aliases: Aliases = ALIASES) {
  const toast = useToast()
  // Read the share link once, on first render.
  const [initialShare] = useState(() => readShareHash(location.hash, periods))
  const [periodId, setPeriodIdState] = useState(() =>
    initialShare.status === 'ok' ? initialShare.plan.periodId : pickDefaultPeriod(periods, gameDay(new Date())).id)
  const basePeriod = periods.find(p => p.id === periodId) ?? periods[0]
  const [boot] = useState(() => {
    const own = loadOwnPlan(basePeriod, loadOwned(), catalog, aliases)
    // A link without the sharer's box is checked against yours.
    const linkAliases = initialShare.status === 'ok' ? aliasesFor(initialShare.owned ?? own.owned, catalog, aliases) : {}
    const link = initialShare.status === 'ok' ? migrateAliases(initialShare.plan, initialShare.owned, linkAliases) : null
    return { own, link, linkAliases, linkHasBox: initialShare.status === 'ok' && initialShare.owned !== null }
  })
  const [owned, setOwnedState] = useState<OwnedMap | null>(boot.own.owned)
  const [ownPlan, setOwnPlan] = useState<Plan>(boot.own.plan)
  const [shared, setShared] = useState<Plan | null>(boot.link?.plan ?? null)
  // The sharer's box (owned + Eidolons). Only in memory: your own box is never touched.
  const [theirBox, setTheirBox] = useState<OwnedMap | null>(boot.linkHasBox ? boot.link!.owned : null)

  const [myCones, setMyCones] = useState<ConeMap>(() => renameCones(loadCones(), aliasesFor(boot.own.owned, catalog, aliases)))
  // The sharer's light cones, in memory only, like their box.
  const [theirCones, setTheirCones] = useState<ConeMap>(() => (initialShare.status === 'ok' ? renameCones(initialShare.cones, boot.linkAliases) : {}))

  useEffect(() => {
    if (initialShare.status === 'broken') toast('This share link is broken or from a newer version.')
    if (initialShare.status === 'unknownPeriod') toast("This plan is for a period this site doesn't have.")
    if (initialShare.status === 'missing') toast("This short link has expired or doesn't exist.")
    if (initialShare.status === 'broken' || initialShare.status === 'unknownPeriod' || initialShare.status === 'missing') clearHash()
  }, [initialShare, toast])

  // Another tab saved (the browser only tells the other tabs): take its version, or the next change here would undo it.
  const custom = !!ownPlan.bans
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && !/^iop\.(plan|owned|cones)\./.test(e.key)) return
      const m = openOwnPlan(basePeriod, custom, loadOwned(), catalog, aliases)
      setOwnedState(m.owned)
      setOwnPlan(m.plan)
      setMyCones(renameCones(loadCones(), aliasesFor(m.owned, catalog, aliases)))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [basePeriod, custom, catalog, aliases])

  const box = shared && theirBox ? theirBox : owned
  // Preview characters are added here, never stored: everyone can plan with them until their patch.
  const owned$ = useMemo(() => withAllPaths(withPreview(ownedSet(box), catalog), catalog), [box, catalog])
  const plan = shared ?? ownPlan
  // A custom plan brings its own bans, enemies and Trial, Fortune and Fairwind lists: everything below reads them from the period as usual.
  const period = useMemo(() => withBans(basePeriod, plan.bans, plan.enemies, plan.specials), [basePeriod, plan.bans, plan.enemies, plan.specials])
  const reducer = useMemo(() => planReducer({ period, catalog, owned: owned$ }), [period, catalog, owned$])

  const dispatch = useCallback((a: PlanAction) => {
    if (shared) { setShared(p => (p ? reducer(p, a) : p)); return }
    if (a.type === 'setExtras') saveExtrasOff(!a.on)
    setOwnPlan(p => {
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
    const m = openOwnPlan(p, custom, owned, catalog, aliases)
    if (m.owned !== owned) setOwnedState(m.owned)
    setOwnPlan(m.plan)
  }, [periods, basePeriod, owned, catalog, aliases])

  /** Custom only: takes the real plan's teams, stages and notes again and keeps the custom bans, enemies and lists. */
  const copyFromBase = useCallback(() => {
    if (shared || !ownPlan.bans) return
    dispatch({ type: 'replace', plan: { ...loadOwnPlan(basePeriod, owned, catalog, aliases).plan, bans: ownPlan.bans, ...(ownPlan.enemies ? { enemies: ownPlan.enemies } : {}) } })
    // Set again one by one, so your characters in the copied teams who are Trials here stay your own copies.
    for (const kind of SPECIAL_KINDS) if (ownPlan.specials?.[kind]) dispatch({ type: 'setSpecials', kind, ids: ownPlan.specials[kind] })
  }, [shared, ownPlan.bans, ownPlan.enemies, ownPlan.specials, dispatch, basePeriod, owned, catalog, aliases])

  /** `cones`: also replaces your light cones (an import or a characters link). */
  const setOwned = useCallback((o: OwnedMap, cones?: ConeMap) => {
    saveOwned(o)
    setOwnedState(o)
    if (cones) { saveCones(cones); setMyCones(cones) }
  }, [])
  const setMyCone = useCallback((charId: string, cone: Cone | null) =>
    setMyCones(all => { const next = withCone(all, charId, cone); saveCones(next); return next }), [])
  /** Changes a character's light cone: yours for good, or the sharer's just on this screen. */
  const setCone = useCallback((charId: string, cone: Cone | null) => {
    if (shared) setTheirCones(all => withCone(all, charId, cone))
    else setMyCone(charId, cone)
  }, [shared, setMyCone])
  /** The same for the Eidolon. */
  const setEidolon = useCallback((charId: string, eidolon: number | null) => {
    if (shared) { setTheirBox(b => b && { ...b, [charId]: eidolon }); return }
    setOwned({ ...owned, [charId]: eidolon })
    rememberEidolon(charId, eidolon)
  }, [shared, owned, setOwned])

  const saveShared = useCallback(() => {
    if (!shared) return
    savePlan(shared)
    setOwnPlan(showExtras(shared, basePeriod))
    setShared(null)
    setTheirBox(null)
    clearHash()
  }, [shared, basePeriod])
  const leaveShared = useCallback(() => { setShared(null); setTheirBox(null); clearHash() }, [])

  // A shared custom plan replaces your custom plan, never the real one: ask about the right one.
  const saveReplaces = useMemo(() => {
    const own = shared && (shared.bans ? loadCustomPlan(basePeriod) : ownPlan)
    return !!own && (own.roster.length > 0 || !!own.enemies || !!own.specials)
  }, [shared, basePeriod, ownPlan])

  const problems = useMemo(
    () => findProblems(plan, period, catalog, owned$),
    [plan, period, catalog, owned$])

  return {
    /** The period the plan is checked against: the real one, or with the custom bans, enemies and lists swapped in. */
    period, basePeriod, periods, setPeriodId, copyFromBase, catalog,
    /** The box the plan is checked against: the sharer's while viewing their link, else yours. */
    owned: box, ownedIds: owned$,
    /** Always your own box (My characters edits this one). */
    myOwned: owned, setOwned,
    /** Light cones to show: the sharer's while viewing their link, else yours. */
    cones: shared ? theirCones : myCones, myCones, setCone, setMyCone,
    /** Missing while viewing an old link without the sharer's box: that screen shows your own characters. */
    setEidolon: shared && !theirBox ? undefined : setEidolon,
    sharedHasBox: !!(shared && theirBox),
    plan, ownPlan, dispatch,
    viewing: (shared ? 'shared' : 'own') as 'own' | 'shared', saveShared, saveReplaces, leaveShared,
    problems, toast,
  }
}

export type Planner = ReturnType<typeof usePlanner>
