import { ELEMENTS, PATHS, type Character, type Element, type Path } from '../data/types'

export interface FilterState { element: Element | null; path: Path | null; q: string }
export const noFilter: FilterState = { element: null, path: null, q: '' }

export function applyFilter(chars: Character[], f: FilterState): Character[] {
  const q = f.q.trim().toLowerCase()
  return chars.filter(c => (!f.element || c.element === f.element) && (!f.path || c.path === f.path) && (!q || c.name.toLowerCase().includes(q)))
}

export default function Filters({ value, onChange, placeholder = 'Search characters…' }:
  { value: FilterState; onChange: (f: FilterState) => void; placeholder?: string }) {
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
        {PATHS.map(p => (
          <button key={p} type="button" className={`chip${value.path === p ? ' on' : ''}`} title={p} aria-label={`Filter ${p}`}
            aria-pressed={value.path === p} onClick={() => onChange({ ...value, path: value.path === p ? null : p })}>
            <img src={encodeURI(`/icons/paths/${p}.png`)} alt="" />
          </button>
        ))}
      </div>
    </div>
  )
}
