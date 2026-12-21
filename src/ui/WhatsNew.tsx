/** Change the id and replace the text below (don't add to it: at most 3 one-line items) to show new news once to everyone who comes back. */
export const NEWS_ID = '2026-12-22'

/** One-time corner card for returning players. It floats, so the page underneath never moves. */
export default function WhatsNew({ onClose }: { onClose: () => void }) {
  return (
    <section className="whats-new" aria-label="What's new">
      <b className="whats-new-title">What's new</b>
      <p><b>Light cones:</b> import your characters again to fill them in, or tap one in a team to change it.</p>
      <p><b>Trial characters you own</b> now join as your own copy. Tap the light cone to use the trial.</p>
      <p className="muted">Thanks to everyone who sent ideas in!</p>
      <div className="whats-new-actions">
        <button type="button" className="btn small primary" onClick={onClose}>Got it</button>
      </div>
    </section>
  )
}
