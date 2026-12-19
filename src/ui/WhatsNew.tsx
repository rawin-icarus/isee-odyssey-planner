/** Change the id (and the text below) to show new news once to everyone who comes back. */
export const NEWS_ID = '2026-12-19'

interface Props { onTry: () => void; onClose: () => void }

/** One-time corner card for returning players. It floats, so the page underneath never moves. */
export default function WhatsNew({ onTry, onClose }: Props) {
  return (
    <section className="whats-new" aria-label="What's new">
      <b className="whats-new-title">What's new</b>
      <p><b>Custom bans:</b> try other element and path bans and see how your teams hold up. Your real plan stays as it is. Find it in the period menu at the top.</p>
      <p className="muted">Also new: import from reliquary-archiver or Kel-Z scanner files, and a "Hide assigned" filter.</p>
      <p className="muted">Thanks to everyone who sent these ideas in!</p>
      <div className="whats-new-actions">
        <button type="button" className="btn small" onClick={onClose}>Got it</button>
        <button type="button" className="btn small primary" onClick={onTry}>Try it</button>
      </div>
    </section>
  )
}
