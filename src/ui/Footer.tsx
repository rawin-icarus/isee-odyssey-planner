import { CHANNEL_URL, ENEMY_ICONS_URL, REPO_URL, SOURCE_URL } from '../config'

export default function Footer() {
  return (
    <footer className="foot">
      <span>Unofficial fan tool. Not affiliated with HoYoverse. Game assets © HoYoverse.</span>
      <span className="links">
        <a href={SOURCE_URL} target="_blank" rel="noreferrer">Source: Developer Radio</a>
        <a href={ENEMY_ICONS_URL} target="_blank" rel="noreferrer">Enemy art: HSR Wiki</a>
        {REPO_URL && <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a>}
        <a href={CHANNEL_URL} target="_blank" rel="noreferrer">Made by ihsr</a>
      </span>
    </footer>
  )
}
