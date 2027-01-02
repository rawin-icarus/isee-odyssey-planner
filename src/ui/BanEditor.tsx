import { useEffect, useRef, useState, type ReactNode } from 'react'
import { allCharacters } from '../data/catalog'
import { ELEMENTS, PATHS, type Period } from '../data/types'
import { bansOf, type Bans } from '../plan/bans'

interface Props {
  /** The ban badges: in Custom they are the button that opens the pop-up. */
  children: ReactNode
  bans: Bans
  /** The real period, for "Reset to … bans" and "Copy from …". */
  base: Period
  onChange: (bans: Bans) => void
  /** Opens the Trial, Fortune and Fairwind window. */
  onSpecials: () => void
  /** Left out when no enemy was changed. */
  onResetEnemies?: () => void
  /** Left out while viewing a shared plan. */
  onCopy?: () => void
  /** Open right away: the player just chose Custom in the dropdown. */
  startOpen?: boolean
}

/** One ban per kind: another one replaces it, the same one lifts it. */
const toggle = <T,>(list: T[], x: T): T[] => (list.includes(x) ? [] : [x])

/** The ban badges as a button, and the pop-up for the Custom mode. It sits in the header, so page scrolling never closes it. */
export default function BanEditor({ children, bans, base, onChange, onSpecials, onResetEnemies, onCopy, startOpen = false }: Props) {
  const [open, setOpen] = useState(startOpen)
  const btn = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc) }
  }, [open])

  // Same rule as the filters: a path shows up once a released character has it (or it is already banned).
  const paths = PATHS.filter(p => bans.paths.includes(p) || allCharacters.some(c => c.path === p && !c.preview))
  const copy = () => {
    if (window.confirm(`Replace your custom teams, stages and notes with the ones from ${base.name}? Your custom bans, enemies and Trial, Fortune and Fairwind characters stay.`)) onCopy?.()
  }
  const resetEnemies = () => { if (window.confirm(`Put back the enemies from ${base.name} on every stage?`)) onResetEnemies?.() }
  const chip = (name: string, icon: string, banned: boolean, onClick: () => void) => (
    <button key={name} type="button" className={`ban-toggle${banned ? ' on' : ''}`} aria-pressed={banned} onClick={onClick}>
      <img src={encodeURI(icon)} alt="" />{name}
    </button>
  )

  return (
    <>
      <button ref={btn} type="button" className="bans ban-edit" title="Change the bans" aria-haspopup="dialog" aria-expanded={open}
        aria-label={`Edit bans: ${[...bans.elements, ...bans.paths].join(', ') || 'none'}`} onClick={() => setOpen(o => !o)}>{children}</button>
      {open && (
        <div ref={box} className="ban-editor" role="dialog" aria-label="Edit custom bans">
          <p className="ban-lead"><b>Tap any enemy on Roster or Stages to change it.</b> This site doesn't add leaked beta enemies, but you can build your own line-up of teams and enemies here and share it with a link.</p>
          <div className="ban-group">Element</div>
          <div className="ban-toggles">
            {ELEMENTS.map(e => chip(e, `/icons/elements/${e}.png`, bans.elements.includes(e),
              () => onChange({ ...bans, elements: toggle(bans.elements, e) })))}
          </div>
          <div className="ban-group">Path</div>
          <div className="ban-toggles">
            {paths.map(p => chip(p, `/icons/paths/${p}.png`, bans.paths.includes(p),
              () => onChange({ ...bans, paths: toggle(bans.paths, p) })))}
          </div>
          <div className="ban-group">Characters</div>
          <div className="ban-toggles">
            {/* Focus first: the window gives it back to whoever had it, and this button is gone by then. */}
            <button type="button" className="ban-toggle" onClick={() => { setOpen(false); btn.current?.focus(); onSpecials() }}>Change Trial, Fortune and Fairwind</button>
          </div>
          <p className="ban-note">Trial and Fairwind characters ignore bans. You can still add banned characters, in case they become one; they stay marked with “!”.</p>
          <div className="ban-actions">
            <button type="button" className="btn small" onClick={() => onChange(bansOf(base))}>Reset to {base.name} bans</button>
            {onResetEnemies && <button type="button" className="btn small" onClick={resetEnemies}>Reset enemies</button>}
            {onCopy && <button type="button" className="btn small" onClick={copy}>Copy from {base.name}</button>}
            <button type="button" className="btn small primary" onClick={() => { setOpen(false); btn.current?.focus() }}>Done</button>
          </div>
        </div>
      )}
    </>
  )
}
