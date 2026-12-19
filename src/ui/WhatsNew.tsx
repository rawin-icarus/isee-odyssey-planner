/** Change the id (and the text below) to show new news once to everyone who comes back. */
export const NEWS_ID = '2026-12-20'

/** One-time corner card for returning players. It floats, so the page underneath never moves. */
export default function WhatsNew({ onClose }: { onClose: () => void }) {
  return (
    <section className="whats-new" aria-label="What's new">
      <b className="whats-new-title">What's new</b>
      <p><b>Swap on one stage:</b> on the Stages tab, drag a character onto one on another stage. Only those two stages change; your teams stay the same.</p>
      <p><b>Enemy info:</b> hover or tap an enemy at the top of the Roster tab to see its weaknesses and resistances. On a computer, hovering works on the Stages tab too.</p>
      <p><b>4★ / 5★ filter:</b> next to the path icons.</p>
      <p><b>Owned trials:</b> trial characters you already own now say “Owned”.</p>
      <p><b>Custom bans:</b> try a different banned element and path. Find it in the period menu at the top.</p>
      <p><b>Also new:</b> switch your Trailblazer’s path, hide assigned characters, and import scanner files.</p>
      <p className="muted">Thanks to everyone who sent ideas in!</p>
      <div className="whats-new-actions">
        <button type="button" className="btn small primary" onClick={onClose}>Got it</button>
      </div>
    </section>
  )
}
