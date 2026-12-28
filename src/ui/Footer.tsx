import { CHANNEL_URL, ENEMY_ICONS_URL, REPO_URL, SOURCE_URL, TURNSTILE_SITE_KEY } from '../config'

export default function Footer({ onFeedback, onNews }: { onFeedback?: () => void; onNews: () => void }) {
  return (
    <footer className="foot">
      <span>Unofficial fan tool. Not affiliated with HoYoverse. Game assets © HoYoverse.</span>
      <span className="links">
        <button type="button" className="linklike" onClick={onNews}>What's new</button>
        {onFeedback && TURNSTILE_SITE_KEY && <button type="button" className="linklike" onClick={onFeedback}>Send feedback</button>}
        <a href={SOURCE_URL} target="_blank" rel="noreferrer">Source: Developer Radio</a>
        <a href={ENEMY_ICONS_URL} target="_blank" rel="noreferrer">Enemy art: HSR Wiki</a>
        {REPO_URL && <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a>}
        <a href={CHANNEL_URL} target="_blank" rel="noreferrer">Made by ihsr</a>
      </span>
    </footer>
  )
}
