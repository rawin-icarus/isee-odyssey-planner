import { useState } from 'react'
import { allCharacters } from '../data/catalog'
import { multiPathName, tbIsMale } from '../data/multiPath'
import type { Catalog, Character, Period } from '../data/types'
import type { PlanAction } from '../plan/plan'
import { SPECIAL_KINDS, type SpecialKind } from '../plan/specials'
import { byRarityThenName } from '../rules/bench'
import Filters, { applyFilter, noFilter } from './Filters'
import Portrait, { portraitLabel } from './Portrait'
import { useToast } from './Toast'
import { useModal } from './useModal'

const TABS: Record<SpecialKind, { name: string; about: string }> = {
  trials: { name: 'Trial', about: 'Everyone can use these, and they ignore bans.' },
  fortune: { name: 'Fortune', about: 'These are buffed in this mode.' },
  fairwind: { name: 'Fairwind', about: 'These ignore bans.' },
}

interface Props { period: Period; catalog: Catalog; ownedIds: Set<string>; dispatch: (a: PlanAction) => void; onClose: () => void }

/** Custom only: choose which characters are Trial, Fortune and Fairwind. */
export default function SpecialsDialog({ period, catalog, ownedIds, dispatch, onClose }: Props) {
  const overlay = useModal(onClose)
  const toast = useToast()
  const [filter, setFilter] = useState(noFilter)
  const base = period.base ?? period
  // Ids this site doesn't know can't be shown, so they don't count.
  const idsOf = (k: SpecialKind) => period[k].filter(id => catalog.has(id))
  const [kind, setKind] = useState<SpecialKind>('trials')
  // Who was in the list when the tab opened: they come first, and nobody moves while you tap.
  const [first, setFirst] = useState(() => idsOf('trials'))
  const ids = idsOf(kind)
  const max = base[kind].length
  const changed = ids.length !== max || ids.some(id => !base[kind].includes(id))

  const openTab = (k: SpecialKind) => { setKind(k); setFirst(idsOf(k)) }
  const toggle = (id: string) => {
    if (ids.includes(id)) dispatch({ type: 'setSpecials', kind, ids: ids.filter(x => x !== id) })
    else if (ids.length >= max) toast(`${TABS[kind].name} is full (${ids.length}/${max}). Take one out first.`)
    else dispatch({ type: 'setSpecials', kind, ids: [...ids, id] })
  }
  const reset = () => { dispatch({ type: 'setSpecials', kind, ids: null }); setFirst(base[kind]) }

  // The Trailblazer has a card per path and gender: show the gender you play, and any already in the list.
  const male = tbIsMale(ownedIds, catalog) !== false
  const otherGender = (c: Character) => multiPathName(c) === 'Trailblazer' && !c.preview && (Number(c.id) % 2 === 1) !== male
  const list = applyFilter(allCharacters, filter)
    .filter(c => !otherGender(c) || first.includes(c.id))
    .sort((a, b) => Number(first.includes(b.id)) - Number(first.includes(a.id)) || byRarityThenName(a, b))

  return (
    <div ref={overlay} className="overlay from-top" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div tabIndex={-1} className="dialog card" role="dialog" aria-modal="true" aria-labelledby="specials-title">
        <div className="dialog-head">
          <h2 id="specials-title">Trial, Fortune and Fairwind</h2>
          <span className="muted">Custom only · click to add or remove</span>
          <button type="button" className="btn primary" onClick={onClose}>Done</button>
        </div>
        <div className="specials-tabs">
          {SPECIAL_KINDS.map(k => (
            <button key={k} type="button" className={`tab${kind === k ? ' on' : ''}`} aria-pressed={kind === k} onClick={() => openTab(k)}>
              {TABS[k].name} {idsOf(k).length}/{base[k].length}
            </button>
          ))}
        </div>
        <div className="specials-about">
          <p className="muted">{TABS[kind].about}</p>
          <button type="button" className="btn small" disabled={!changed} onClick={reset}>Reset to {base.name}</button>
        </div>
        <Filters value={filter} onChange={setFilter} />
        <div className="char-grid">
          {list.map(c => {
            const on = ids.includes(c.id)
            return (
              <div key={c.id} className="char-cell">
                <Portrait id={c.id} char={c} size={48} role="button" tabIndex={0} aria-pressed={on} aria-label={portraitLabel(c.id, c)}
                  className={on ? 'owned' : 'not-owned'}
                  trial={period.trials.includes(c.id)} fortune={period.fortune.includes(c.id)} fairwind={period.fairwind.includes(c.id)}
                  onClick={() => toggle(c.id)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(c.id) } }} />
                <span className="char-name">{c.name}</span>
              </div>
            )
          })}
          {list.length === 0 && <p className="muted">No characters match.</p>}
        </div>
      </div>
    </div>
  )
}
