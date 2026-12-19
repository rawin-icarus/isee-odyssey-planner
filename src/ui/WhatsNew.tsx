/** Change the id (and the text below) to show new news once to everyone who comes back. */
export const NEWS_ID = '2026-12-19'

interface Props { onTry: () => void; onClose: () => void }

/** One-time corner card for returning players. It floats, so the page underneath never moves. */
export default function WhatsNew({ onTry, onClose }: Props) {
  return (
    <section className="whats-new" aria-label="What's new">
      <b className="whats-new-title">What's new</b>
      <p><b>Custom bans:</b> try other element and path bans and see how your teams hold up. Your real plan stays as it is. Find it in the period menu at the top.</p>
      <p><b>Trailblazer path:</b> tap the path badge on your Trailblazer to switch path. They keep their spot and stages.</p>
      <p><b>Hide assigned:</b> hide characters already in a team from your list.</p>
      <p className="muted">My characters can now import scanner files too. Thanks to everyone who sent ideas in!</p>
      <div className="whats-new-actions">
        <button type="button" className="btn small" onClick={onClose}>Got it</button>
        <button type="button" className="btn small primary" onClick={onTry}>Try Custom bans</button>
      </div>
    </section>
  )
}
