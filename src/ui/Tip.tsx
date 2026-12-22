import type { ReactNode } from 'react'

/** An ⓘ that shows its how-to text on hover, tap or focus. */
export default function Tip({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <span className="tip-wrap">
      <button type="button" className="tip-i" aria-label={label} aria-describedby={id}>i</button>
      <span role="tooltip" id={id} className="tip-pop">{children}</span>
    </span>
  )
}
