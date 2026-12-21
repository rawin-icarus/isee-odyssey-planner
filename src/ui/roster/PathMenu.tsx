import { useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Catalog, Character, Period } from '../../data/types'
import { canPlace, eligibility } from '../../rules/eligibility'
import { keepInside, useMenu } from './useMenu'

interface Props {
  /** The Trailblazer card this badge sits on. */
  current: string
  /** Released paths to offer (one gender). */
  paths: Character[]
  catalog: Catalog
  period: Period
  onPick: (id: string) => void
}

/**
 * Gold path badge on a Trailblazer card. Opens a list of paths; banned ones are greyed out with the reason (in Custom bans they can still be picked).
 */
export default function PathMenu({ current, paths, catalog, period, onPick }: Props) {
  const btn = useRef<HTMLButtonElement>(null)
  const { open, setOpen, menu, style } = useMenu<HTMLUListElement>(btn, paths.length)
  const cur = catalog.get(current)

  return (
    <>
      <button ref={btn} type="button" className="b-path" aria-label="Change Trailblazer path" aria-haspopup="listbox" aria-expanded={open}
        title="Change path" {...keepInside}
        onClick={e => { e.stopPropagation(); setOpen(o => !o) }}>
        {cur && <img src={`/icons/paths/${cur.path}.png`} alt="" draggable={false} />}
      </button>
      {open && createPortal(
        <ul ref={menu} role="listbox" aria-label="Trailblazer path" className="path-menu card" style={style} {...keepInside}>
          {paths.map(c => {
            const elig = eligibility(c.id, period, catalog)
            const can = canPlace(c.id, period, catalog).ok
            const on = c.id === current
            const pick = () => { if (!can) return; setOpen(false); if (!on) onPick(c.id) }
            return (
              <li key={c.id} role="option" aria-selected={on} aria-disabled={!can || undefined} tabIndex={can ? 0 : -1}
                aria-label={[c.path, c.element, elig.ok ? undefined : elig.reason].filter(Boolean).join(' · ')}
                className={`path-opt${on ? ' on' : ''}${elig.ok ? '' : can ? ' marked' : ' off'}`}
                onClick={pick} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick() } }}>
                <img src={`/icons/paths/${c.path}.png`} alt="" />
                <span>{c.path}</span>
                <small>{elig.ok ? c.element : elig.reason}</small>
              </li>
            )
          })}
        </ul>,
        document.body,
      )}
    </>
  )
}
