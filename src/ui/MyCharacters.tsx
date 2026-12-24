import { useEffect, useMemo, useRef, useState } from 'react'
import { allCharacters } from '../data/catalog'
import { MULTI_PATH, countCharacters, multiPathName, ownedPaths, pathsOf } from '../data/multiPath'
import type { Character } from '../data/types'
import { charsLink } from '../plan/charsLink'
import type { Cone, ConeMap } from '../plan/cones'
import { loadEidolonMemory, rememberEidolon, saveEidolonMemory, type OwnedMap } from '../plan/storage'
import Filters, { applyFilter, noFilter } from './Filters'
import ImportBox from './ImportBox'
import ConePicker from './roster/ConePicker'
import PathMenu from './roster/PathMenu'
import Portrait, { portraitLabel } from './Portrait'
import { useToast } from './Toast'
import { useModal } from './useModal'

interface Props { owned: OwnedMap | null; setOwned: (o: OwnedMap, cones?: ConeMap) => void; cones?: ConeMap; onCone?: (charId: string, cone: Cone | null) => void; onClose: () => void; characters?: Character[] }

const byRarityThenName = (a: Character, b: Character) => b.rarity - a.rarity || a.name.localeCompare(b.name)

export default function MyCharacters({ owned, setOwned, cones = {}, onCone = () => {}, onClose, characters = allCharacters }: Props) {
  const overlay = useModal()
  const [filter, setFilter] = useState(noFilter)
  // Upcoming characters only live in the roster's Upcoming row: they can't be owned before their patch.
  const catalog = useMemo(() => new Map(characters.map(c => [c.id, c])), [characters])
  const own = owned ?? {}
  const count = countCharacters(Object.keys(own), catalog)
  /** Paths picked in the badge menus: they only choose which Eidolon and light cone you see here. */
  const [pathPicks, setPathPicks] = useState<string[]>([])
  // One card per character, with every path it can switch to. Both Trailblazer genders until one is ticked.
  const cards = characters.filter(c => !c.preview && !multiPathName(c)).map(c => [c])
  for (const name of MULTI_PATH) {
    const mine = ownedPaths(new Set(Object.keys(own)), catalog, name)
    const all = mine.length ? [mine] : characters.filter(c => multiPathName(c) === name).map(c => pathsOf(catalog, c))
    cards.push(...all.filter((paths, i) => paths.length && all.findIndex(p => p[0] === paths[0]) === i))
  }
  const list = cards.flatMap(paths => {
    const hits = applyFilter(paths, filter)
    const c = hits.find(p => pathPicks.includes(p.id)) ?? hits.find(p => p.id in own) ?? hits[0]
    return c ? [{ c, paths }] : []
  }).sort((a, b) => byRarityThenName(a.c, b.c))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Several quick clicks can land before the next render; build each change on the latest value.
  const latest = useRef(own)
  latest.current = own
  const commit = (next: OwnedMap) => { latest.current = next; setOwned(next) }
  /** Ticks or unticks the character: every path (and both Trailblazer genders) goes, and every known Eidolon comes back. */
  const toggle = (c: Character, paths: Character[]) => {
    const next = { ...latest.current }
    const name = multiPathName(c)
    const ticked = Object.keys(next).filter(id => id === c.id || (name && multiPathName(catalog.get(id)) === name))
    const memory = loadEidolonMemory()
    for (const id of ticked) {
      rememberEidolon(id, next[id])
      delete next[id]
    }
    if (!ticked.length) for (const p of paths) if (p === c || p.id in memory) next[p.id] = memory[p.id] ?? null
    commit(next)
  }
  const [confirmClear, setConfirmClear] = useState(false)
  const clearAll = () => {
    // Keep known Eidolons so ticking a character again (or re-importing) restores them.
    const memory = { ...loadEidolonMemory() }
    for (const [id, e] of Object.entries(latest.current)) if (e !== null) memory[id] = e
    saveEidolonMemory(memory)
    commit({})
    setConfirmClear(false)
  }
  const toast = useToast()
  // Shown only when the browser blocks copying, to copy by hand.
  const [manualCopy, setManualCopy] = useState(false)
  const link = charsLink(own, `${location.origin}/`, cones)
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setManualCopy(false)
      toast('Link copied. Open it on your other device.')
    } catch {
      setManualCopy(true)
    }
  }
  const setEidolon = (id: string, e: number | null) => {
    commit({ ...latest.current, [id]: e })
    rememberEidolon(id, e)
  }

  return (
    <div ref={overlay} className="overlay from-top" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div tabIndex={-1} className="dialog card" role="dialog" aria-modal="true" aria-labelledby="mychars-title">
        <div className="dialog-head">
          <h2 id="mychars-title">My characters</h2>
          <span className="muted">{count} owned · click to tick the characters you have</span>
          <div className="dialog-actions">
            {confirmClear ? (
              <>
                <button type="button" className="btn danger" onClick={clearAll}>Yes, clear {count}</button>
                <button type="button" className="btn" onClick={() => setConfirmClear(false)}>Cancel</button>
              </>
            ) : (
              <>
                <button type="button" className="btn" disabled={count === 0} onClick={copyLink}>Copy link for another device</button>
                <button type="button" className="btn" disabled={count === 0} onClick={() => setConfirmClear(true)}>Clear all</button>
              </>
            )}
            <button type="button" className="btn primary" onClick={onClose}>Done</button>
          </div>
        </div>
        {manualCopy && count > 0 && (
          <label className="manual-copy">
            <span>Your browser blocked copying. Copy this link and open it on your other device:</span>
            <input readOnly aria-label="Characters link" value={link} onFocus={e => e.target.select()} />
          </label>
        )}
        <ImportBox owned={owned} setOwned={setOwned} cones={cones} />
        <Filters value={filter} onChange={setFilter} />
        <div className="char-grid">
          {list.map(({ c, paths }) => {
            const lit = paths.some(p => p.id in own)
            const press = () => toggle(c, paths)
            const name = multiPathName(c)
            // Two Trailblazer cards are only there to choose from.
            const gender = name === 'Trailblazer' && !lit ? (Number(c.id) % 2 ? 'male' : 'female') : undefined
            return (
            <div key={paths[0].id} className="char-cell">
              <Portrait
                id={c.id} char={c} size={48}
                role="button" tabIndex={0}
                aria-pressed={lit}
                aria-label={portraitLabel(c.id, c, [gender, lit ? 'owned' : undefined])}
                className={lit ? 'owned' : 'not-owned'}
                cone={lit ? cones[c.id] : undefined}
                conePicker={lit ? <ConePicker name={c.name} path={c.path} value={cones[c.id]} onChange={cone => onCone(c.id, cone)}
                  eidolon={{ value: own[c.id], onChange: e => setEidolon(c.id, e), askUnknown: true }} /> : undefined}
                onClick={press}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press() } }}
              >{name && <PathMenu current={c.id} paths={paths} catalog={catalog} onPick={to => setPathPicks(all => [...all.filter(x => !paths.some(p => p.id === x)), to])} />}</Portrait>
              <span className="char-name">{name ?? c.name}{gender && (gender === 'male' ? ' ♂\uFE0E' : ' ♀\uFE0E')}</span>
            </div>
            )
          })}
          {list.length === 0 && <p className="muted">No characters match.</p>}
        </div>
      </div>
    </div>
  )
}
