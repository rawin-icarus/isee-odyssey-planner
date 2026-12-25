import { useEffect, useRef, useState } from 'react'

/**
 * Keeps the keyboard and screen readers in a pop-up: the page behind it is switched off while it is open,
 * and focus goes back to where it was afterwards. Put the ref on the `.overlay`.
 */
export function useModal(onEscape: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  // Read while rendering: an autoFocus inside the pop-up has already moved focus by the time effects run.
  const [opener] = useState(() => document.activeElement)
  useEffect(() => {
    const overlay = ref.current!
    const behind = [...overlay.parentElement!.children].filter(el => el !== overlay)
    behind.forEach(el => el.setAttribute('inert', ''))
    if (!overlay.contains(document.activeElement)) overlay.querySelector<HTMLElement>('[role=dialog]')?.focus()
    return () => {
      behind.forEach(el => el.removeAttribute('inert'))
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [opener])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onEscape() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onEscape])
  return ref
}
