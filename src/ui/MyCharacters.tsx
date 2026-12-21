import { useEffect, useMemo, useRef, useState } from 'react'
import { allCharacters } from '../data/catalog'
import type { Character } from '../data/types'
import { charsLink } from '../plan/charsLink'
import type { Cone, ConeMap } from '../plan/cones'
import { loadEidolonMemory, saveEidolonMemory, type OwnedMap } from '../plan/storage'
import Filters, { applyFilter, noFilter } from './Filters'
import ImportBox from './ImportBox'
import ConePicker from './roster/ConePicker'
import Portrait, { portraitLabel } from './Portrait'
import { useToast } from './Toast'

interface Props { owned: OwnedMap | null; setOwned: (o: OwnedMap, cones?: ConeMap) => void; cones?: ConeMap; onCone?: (charId: string, cone: Cone | null) => void; onClose: () => void; characters?: Character[] }

const byRarityThenName = (a: Character, b: Character) => b.rarity - a.rarity || a.name.localeCompare(b.name)

export default function MyCharacters({ owned, setOwned, cones = {}, onCone = () => {}, onClose, characters = allCharacters }: Props) {
  const [filter, setFilter] = useState(noFilter)
  // Upcoming characters only live in the roster's Upcoming row: they can't be owned before their patch.
  const list = useMemo(() => applyFilter(characters.filter(c => !c.preview), filter).sort(byRarityThenName), [characters, filter])
  const own = owned ?? {}
  const count = Object.keys(own).length

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Several quick clicks can land before the next render; build each change on the latest value.
  const latest = useRef(own)
  latest.current = own
  const commit = (next: OwnedMap) => { latest.current = next; setOwned(next) }
  const toggle = (id: string) => {
    const next = { ...latest.current }
    const memory = loadEidolonMemory()
    if (id in next) {
      const e = next[id]
      if (e !== null) saveEidolonMemory({ ...memory, [id]: e })
      delete next[id]
    } else next[id] = memory[id] ?? null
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
  const setEidolon = (id: string, value: string) => {
    const e = value === '' ? null : Number(value)
    commit({ ...latest.current, [id]: e })
    if (e !== null) saveEidolonMemory({ ...loadEidolonMemory(), [id]: e })
  }

  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="dialog card" role="dialog" aria-modal="true" aria-labelledby="mychars-title">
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
          {list.map(c => {
            const lit = c.id in own
            const press = () => toggle(c.id)
            return (
            <div key={c.id} className="char-cell">
              <Portrait
                id={c.id} char={c} size={48}
                role="button" tabIndex={0}
                aria-pressed={lit}
                aria-label={portraitLabel(c.id, c, [lit ? 'owned' : undefined])}
                className={lit ? 'owned' : 'not-owned'}
                eidolon={own[c.id]}
                cone={lit ? cones[c.id] : undefined}
                conePicker={lit ? <ConePicker name={c.name} path={c.path} value={cones[c.id]} onChange={cone => onCone(c.id, cone)}
                  eidolon={{ value: own[c.id], onChange: e => setEidolon(c.id, String(e)) }} /> : undefined}
                onClick={press}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press() } }}
              />
              <span className="char-name">{c.name}</span>
              {c.id in own && (
                <select className="e-pick" aria-label={`Eidolon for ${c.name}`} value={own[c.id] ?? ''}
                  onChange={e => setEidolon(c.id, e.target.value)}>
                  <option value="">E?</option>
                  {[0, 1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>E{n}</option>)}
                </select>
              )}
            </div>
            )
          })}
          {list.length === 0 && <p className="muted">No characters match.</p>}
        </div>
      </div>
    </div>
  )
}
