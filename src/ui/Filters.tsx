import { allCharacters } from '../data/catalog'
import { ELEMENTS, PATHS, type Character, type Element, type Path } from '../data/types'

export interface FilterState { element: Element | null; path: Path | null; rarity: Character['rarity'] | null; q: string }
export const noFilter: FilterState = { element: null, path: null, rarity: null, q: '' }

export function applyFilter(chars: Character[], f: FilterState): Character[] {
  const q = f.q.trim().toLowerCase()
  return chars.filter(c => (!f.element || c.element === f.element) && (!f.path || c.path === f.path) && (!f.rarity || c.rarity === f.rarity) && (!q || c.name.toLowerCase().includes(q)))
}

export default function Filters({ value, onChange, placeholder = 'Search characters…', characters = allCharacters, hideBanned, hideAssigned, onAddEdit }:
  { value: FilterState; onChange: (f: FilterState) => void; placeholder?: string; characters?: Character[]
    /** Shows a "Hide banned" chip at the end of the row when given. */
    hideBanned?: { on: boolean; onToggle: () => void }
    /** Shows a "Hide assigned" chip after it when given. */
    hideAssigned?: { on: boolean; onToggle: () => void }
    /** Shows a "+ Add / edit" chip at the end of the row (opens My characters) when given. */
    onAddEdit?: () => void }) {
  // A path gets a filter once a released character has it (a new path with only upcoming characters waits for its patch).
  const paths = PATHS.filter(p => characters.some(c => c.path === p && !c.preview))
  return (
    <div className="filters">
      <input className="search" type="search" placeholder={placeholder} value={value.q} onChange={e => onChange({ ...value, q: e.target.value })} />
      <div className="chips">
        {ELEMENTS.map(e => (
          <button key={e} type="button" className={`chip${value.element === e ? ' on' : ''}`} title={e} aria-label={`Filter ${e}`}
            aria-pressed={value.element === e} onClick={() => onChange({ ...value, element: value.element === e ? null : e })}>
            <img src={`/icons/elements/${e}.png`} alt="" />
          </button>
        ))}
        <span className="chip-sep" />
        {paths.map(p => (
          <button key={p} type="button" className={`chip${value.path === p ? ' on' : ''}`} title={p} aria-label={`Filter ${p}`}
            aria-pressed={value.path === p} onClick={() => onChange({ ...value, path: value.path === p ? null : p })}>
            <img src={encodeURI(`/icons/paths/${p}.png`)} alt="" />
          </button>
        ))}
        <span className="chip-sep" />
        {([5, 4] as const).map(r => (
          <button key={r} type="button" className={`chip chip-star${value.rarity === r ? ' on' : ''}`} title={`${r}-star characters`}
            aria-label={`Filter ${r}-star`} aria-pressed={value.rarity === r}
            onClick={() => onChange({ ...value, rarity: value.rarity === r ? null : r })}>{r}★</button>
        ))}
        {hideBanned && (
          <>
            <span className="chip-sep" />
            <button type="button" className={`chip chip-text${hideBanned.on ? ' on' : ''}`} aria-pressed={hideBanned.on}
              title="Hide characters that are banned this period (Fairwind characters stay)" onClick={hideBanned.onToggle}>
              Hide banned
            </button>
          </>
        )}
        {hideAssigned && (
          <button type="button" className={`chip chip-text${hideAssigned.on ? ' on' : ''}`} aria-pressed={hideAssigned.on}
            title="Hide characters already in a team. To take one out, use its team box." onClick={hideAssigned.onToggle}>
            Hide assigned
          </button>
        )}
        {onAddEdit && (
          <button type="button" className="chip chip-text chip-action" onClick={onAddEdit}
            title="Opens My characters: tick what you own, set Eidolons or import from HoYoLAB">+ Add / edit</button>
        )}
      </div>
    </div>
  )
}
