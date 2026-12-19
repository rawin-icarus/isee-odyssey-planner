import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Catalog, Character, Period } from '../../data/types'
import { canPlace, eligibility } from '../../rules/eligibility'

interface Props {
  /** The Trailblazer card this badge sits on. */
  current: string
  /** Released paths to offer (one gender). */
  paths: Character[]
  catalog: Catalog
  period: Period
  onPick: (id: string) => void
}

/** Stops the click from reaching the card (which would add/remove it) and the press from starting a drag. */
const stop = (e: React.SyntheticEvent) => e.stopPropagation()

/**
 * Gold path badge on a Trailblazer card. Opens a list of paths; banned ones are greyed out with the reason (in Custom bans they can still be picked).
 * The list is drawn in a portal at a fixed position, so no scrolling box or team card can clip it.
 */
export default function PathMenu({ current, paths, catalog, period, onPick }: Props) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const cur = catalog.get(current)

  useLayoutEffect(() => {
    if (!open || !btn.current) return
    const r = btn.current.getBoundingClientRect()
    // Open upward when the list wouldn't fit below the badge.
    const h = list.current?.offsetHeight ?? paths.length * 32 + 8
    const top = r.bottom + 6 + h > window.innerHeight - 8 && r.top - 6 - h >= 8 ? r.top - 6 - h : r.bottom + 6
    setAt({ left: Math.max(8, Math.min(r.left - 8, window.innerWidth - 220)), top })
  }, [open, paths.length])

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => { if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    const hide = () => setOpen(false)
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc, true)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', esc, true)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [open])

  return (
    <>
      <button ref={btn} type="button" className="b-path" aria-label="Change Trailblazer path" aria-haspopup="listbox" aria-expanded={open}
        title="Change path" onPointerDown={stop} onKeyDown={stop}
        onClick={e => { stop(e); setOpen(o => !o) }}>
        {cur && <img src={`/icons/paths/${cur.path}.png`} alt="" draggable={false} />}
      </button>
      {open && createPortal(
        <ul ref={list} role="listbox" aria-label="Trailblazer path" className="path-menu card"
          style={at ? { left: at.left, top: at.top } : { visibility: 'hidden' }}
          // React events from a portal still bubble to the card underneath: keep them here.
          onPointerDown={stop} onClick={stop} onKeyDown={stop}>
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
