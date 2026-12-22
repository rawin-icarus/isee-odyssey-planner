import { useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Catalog, Character, Period } from '../../data/types'
import { multiPathName } from '../../data/multiPath'
import { canPlace, eligibility } from '../../rules/eligibility'
import { OK } from '../../rules/result'
import { keepInside, useMenu } from './useMenu'

interface Props {
  /** The Trailblazer or March 7th card this badge sits on. */
  current: string
  /** Released paths to offer (a Trailblazer: one gender). */
  paths: Character[]
  catalog: Catalog
  /** Left out where bans don't matter (My characters). */
  period?: Period
  onPick: (id: string) => void
}

/**
 * Gold path badge on a character with several paths. Opens a list of paths; banned ones are greyed out with the reason (in Custom bans they can still be picked).
 */
export default function PathMenu({ current, paths, catalog, period, onPick }: Props) {
  const btn = useRef<HTMLButtonElement>(null)
  const { open, setOpen, menu, style } = useMenu<HTMLUListElement>(btn, paths.length)
  const cur = catalog.get(current)
  const label = `${multiPathName(cur)} path`

  return (
    <>
      <button ref={btn} type="button" className="b-path" aria-label={`Change ${label}`} aria-haspopup="listbox" aria-expanded={open}
        title="Change path" {...keepInside}
        onClick={e => { e.stopPropagation(); setOpen(o => !o) }}>
        {cur && <img src={`/icons/paths/${cur.path}.png`} alt="" draggable={false} />}
      </button>
      {open && createPortal(
        <ul ref={menu} role="listbox" aria-label={label} className="path-menu card" style={style} {...keepInside}>
          {paths.map(c => {
            const elig = period ? eligibility(c.id, period, catalog) : OK
            const can = !period || canPlace(c.id, period, catalog).ok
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
