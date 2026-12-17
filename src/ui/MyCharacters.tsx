import { useEffect, useMemo, useRef, useState } from 'react'
import { allCharacters } from '../data/catalog'
import type { Character } from '../data/types'
import { loadEidolonMemory, saveEidolonMemory, type OwnedMap } from '../plan/storage'
import Filters, { applyFilter, noFilter } from './Filters'
import ImportBox from './ImportBox'
import { useToast } from './Toast'
import Portrait, { portraitLabel } from './Portrait'

interface Props { owned: OwnedMap | null; setOwned: (o: OwnedMap) => void; onClose: () => void; characters?: Character[] }

const byRarityThenName = (a: Character, b: Character) => b.rarity - a.rarity || a.name.localeCompare(b.name)

export default function MyCharacters({ owned, setOwned, onClose, characters = allCharacters }: Props) {
  const [filter, setFilter] = useState(noFilter)
  const toast = useToast()
  const list = useMemo(() => applyFilter(characters, filter).sort(byRarityThenName), [characters, filter])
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
              <button type="button" className="btn" disabled={count === 0} onClick={() => setConfirmClear(true)}>Clear all</button>
            )}
            <button type="button" className="btn primary" onClick={onClose}>Done</button>
          </div>
        </div>
        <ImportBox owned={owned} setOwned={setOwned} />
        <Filters value={filter} onChange={setFilter} />
        <div className="char-grid">
          {list.map(c => {
            // Preview characters are owned by everyone until their patch: shown lit, not toggleable.
            const lit = !!c.preview || c.id in own
            const press = () => (c.preview ? toast(`Everyone can plan with ${c.name} until ${c.preview} is out`) : toggle(c.id))
            return (
            <div key={c.id} className="char-cell">
              <Portrait
                id={c.id} char={c} size={48}
                role="button" tabIndex={0}
                aria-pressed={lit}
                aria-label={portraitLabel(c.id, c, [lit ? 'owned' : undefined])}
                className={lit ? 'owned' : 'not-owned'}
                eidolon={own[c.id]}
                onClick={press}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press() } }}
              />
              <span className="char-name">{c.name}</span>
              {c.id in own && !c.preview && (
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
