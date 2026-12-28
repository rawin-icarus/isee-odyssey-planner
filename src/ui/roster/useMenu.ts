import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'

/** Stops an event from reaching the card underneath (a click would remove the character, a press would start a drag). */
const stop = (e: React.SyntheticEvent) => e.stopPropagation()
/** Escape goes on, so the window the button sits in can close. */
const stopKey = (e: React.KeyboardEvent) => { if (e.key !== 'Escape') stop(e) }
/** For the menu's button and the menu itself: React events from a portal still bubble to the card. */
export const keepInside = { onPointerDown: stop, onMouseDown: stop, onTouchStart: stop, onKeyDown: stopKey, onClick: stop }

/**
 * A menu drawn in a portal at a fixed position next to its button, so no scrolling box or team card can clip it.
 * Opens upward when it wouldn't fit below. Closes on Escape (only the menu, not a window it sits in), a press outside, scrolling the page or resizing.
 * While a text box in it is in use, scrolling and resizing keep it open: a phone's keyboard does both.
 * `other`: a second button for the same menu, so pressing it counts as inside.
 * `content`: change it when the menu's size changes, to place it again.
 */
export function useMenu<T extends HTMLElement>(btn: RefObject<HTMLButtonElement | null>, content?: unknown, other?: RefObject<HTMLButtonElement | null>) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  const menu = useRef<T>(null)
  const close = useCallback(() => setOpen(false), [])

  useLayoutEffect(() => {
    if (!open || !btn.current || !menu.current) return
    const r = btn.current.getBoundingClientRect()
    const { offsetHeight: h, offsetWidth: w } = menu.current
    const below = r.bottom + 6, above = r.top - 6 - h
    const top = below + h <= window.innerHeight - 8 ? below : above >= 8 ? above : Math.max(8, window.innerHeight - 8 - h)
    setAt({ left: Math.max(8, Math.min(r.left - 8, window.innerWidth - w - 8)), top })
  }, [open, content, btn])

  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => { if (![menu, btn, other].some(r => r?.current?.contains(e.target as Node))) close() }
    const typing = () => document.activeElement instanceof HTMLInputElement && !!menu.current?.contains(document.activeElement)
    const scrolled = (e: Event) => { if (!menu.current?.contains(e.target as Node) && !typing()) close() }
    const resized = () => { if (!typing()) close() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); btn.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', esc, true)
    window.addEventListener('scroll', scrolled, true)
    window.addEventListener('resize', resized)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', esc, true)
      window.removeEventListener('scroll', scrolled, true)
      window.removeEventListener('resize', resized)
    }
  }, [open, close, btn, other])

  // Not visibility: hidden, which would refuse the focus a menu takes as it opens.
  const style: CSSProperties = at ? { left: at.left, top: at.top } : { opacity: 0 }
  return { open, setOpen, menu, style }
}
