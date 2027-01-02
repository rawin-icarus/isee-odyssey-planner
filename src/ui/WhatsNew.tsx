/** Change the id and replace the text below (don't add to it: at most 3 one-line items) to show new news once to everyone who comes back. */
export const NEWS_ID = '2027-01-02'

/** Corner card, shown once to returning players; the footer link opens it again. It floats, so the page underneath never moves. */
export default function WhatsNew({ onClose }: { onClose: () => void }) {
  return (
    <section className="whats-new" aria-label="What's new">
      <b className="whats-new-title">What's new</b>
      <p><b>Trial, Fortune and Fairwind:</b> choose Custom in the period menu, then tap Change next to Trial characters on Roster to pick your own.</p>
      <p><b>Asking for beta enemies?</b> I won't add leaked beta enemies here, but you can build your own line-up of teams and enemies in Custom (tap any enemy on Roster or Stages) and share it with a link.</p>
      <p className="muted">Thanks to everyone who sent ideas in!</p>
      <div className="whats-new-actions">
        <button type="button" className="btn small primary" onClick={onClose}>Got it</button>
      </div>
    </section>
  )
}
