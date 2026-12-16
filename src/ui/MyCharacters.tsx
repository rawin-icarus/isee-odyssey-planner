import { useEffect, useMemo, useRef, useState } from 'react'
import { allCharacters } from '../data/catalog'
import type { Character } from '../data/types'
import type { OwnedMap } from '../plan/storage'
import Filters, { applyFilter, noFilter } from './Filters'
import ImportBox from './ImportBox'
import Portrait, { portraitLabel } from './Portrait'

interface Props { owned: OwnedMap | null; setOwned: (o: OwnedMap) => void; onClose: () => void; characters?: Character[] }

const byRarityThenName = (a: Character, b: Character) => b.rarity - a.rarity || a.name.localeCompare(b.name)

export default function MyCharacters({ owned, setOwned, onClose, characters = allCharacters }: Props) {
  const [filter, setFilter] = useState(noFilter)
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
  const toggle = (id: string) => {
    const next = { ...latest.current }
    if (id in next) delete next[id]
    else next[id] = null
    latest.current = next
    setOwned(next)
  }

  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="dialog card" role="dialog" aria-modal="true" aria-labelledby="mychars-title">
        <div className="dialog-head">
          <h2 id="mychars-title">My characters</h2>
          <span className="muted">{count} owned · click to tick the characters you have</span>
          <button type="button" className="btn primary" onClick={onClose}>Done</button>
        </div>
        <ImportBox owned={owned} setOwned={setOwned} />
        <Filters value={filter} onChange={setFilter} />
        <div className="char-grid">
          {list.map(c => (
            <div key={c.id} className="char-cell">
              <Portrait
                id={c.id} char={c} size={48}
                role="button" tabIndex={0}
                aria-pressed={c.id in own}
                aria-label={portraitLabel(c.id, c, [c.id in own ? 'owned' : undefined])}
                className={c.id in own ? 'owned' : 'not-owned'}
                eidolon={own[c.id]}
                onClick={() => toggle(c.id)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(c.id) } }}
              />
              <span className="char-name">{c.name}</span>
            </div>
          ))}
          {list.length === 0 && <p className="muted">No characters match.</p>}
        </div>
      </div>
    </div>
  )
}
