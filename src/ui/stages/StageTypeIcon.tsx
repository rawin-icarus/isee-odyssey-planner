import type { Stage } from '../../data/types'

/** Card icon by stage type: crossed swords (normal wave), horned skull (elite), crown (boss). */
export function StageTypeIcon({ type }: { type: Stage['type'] }) {
  if (type === 'boss') return <svg data-icon="boss" viewBox="0 0 24 24" aria-hidden><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z" /><path d="M5 21h14" /></svg>
  if (type === 'elite') return <svg data-icon="elite" viewBox="0 0 24 24" aria-hidden><path d="M5 3c0 3 1 5 3 6M19 3c0 3-1 5-3 6" /><path d="M12 6a6 6 0 0 0-6 6v3l2 2v3h8v-3l2-2v-3a6 6 0 0 0-6-6z" /><circle cx="9.5" cy="12.5" r="1.3" className="dot" /><circle cx="14.5" cy="12.5" r="1.3" className="dot" /></svg>
  return <svg data-icon="normal" viewBox="0 0 24 24" aria-hidden><path d="M4 4l12 12M14 18l4-4M16 16l4 4M20 4 8 16M6 14l4 4M8 16l-4 4" /></svg>
}
