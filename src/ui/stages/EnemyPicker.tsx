import { useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { enemies, findEnemies, UNKNOWN_ICON, type ListedEnemy } from '../../data/enemies'
import { ELEMENTS, type Element, type Stage } from '../../data/types'
import { ENEMY_NAME_MAX, type CustomEnemy } from '../../plan/enemies'
import { keepInside, useMenu } from '../roster/useMenu'
import { useLongPress } from '../useLongPress'

interface Props {
  /** With the player's enemy already in it. */
  stage: Stage
  /** The period's own stages. Picking a stage's own enemy again counts as not changed. */
  ownStages: Stage[]
  /** The player's choice, when they changed this stage. */
  value: CustomEnemy | undefined
  onChange: (enemy: CustomEnemy | null) => void
  /** The enemy picture, which becomes the button. */
  children: ReactNode
  button?: ComponentProps<'button'>
}

const fullName = (e: ListedEnemy) => (e.short ? `${e.short} (${e.name})` : e.name)

function WeakChips({ label, on, onClick }: { label: string; on: (e: Element) => boolean; onClick: (e: Element) => void }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {ELEMENTS.map(e => (
        <button key={e} type="button" className={`chip${on(e) ? ' on' : ''}`} aria-pressed={on(e)} aria-label={e} title={e} onClick={() => onClick(e)}>
          <img src={`/icons/elements/${e}.png`} alt="" />
        </button>
      ))}
    </div>
  )
}

/** Custom only: an enemy picture (on a stage card or in the Roster's enemy row) that opens a popup to choose another enemy. */
export default function EnemyPicker({ stage, ownStages, value, onChange, children, button }: Props) {
  const [kind, setKind] = useState<ListedEnemy['kind']>('elite')
  const [weak, setWeak] = useState<Element | null>(null)
  const [query, setQuery] = useState('')
  const btn = useRef<HTMLButtonElement>(null)
  const nameBox = useRef<HTMLInputElement>(null)
  const typed = value !== undefined && typeof value !== 'string' ? value : null
  const found = findEnemies(kind, weak, query)
  const { open, setOpen, menu, style } = useMenu<HTMLDivElement>(btn, `${kind} ${!!typed} ${found.length > 48}`)
  const press = useLongPress()
  const ownIcon = ownStages.find(s => s.id === stage.id)?.enemy?.icon

  const toggle = () => {
    // Players see the game's "normal" stages as elite fights, and its elite stages as bosses.
    setKind(stage.type === 'normal' ? 'elite' : 'boss')
    setWeak(null)
    setQuery('')
    setOpen(o => !o)
  }
  const describe = () => {
    // Drawn at once: iPhones only open the keyboard for a text box focused during the tap itself.
    if (!typed) flushSync(() => onChange({ name: '', weaknesses: [] }))
    nameBox.current?.focus()
  }
  const listed = typeof value === 'string' ? enemies.get(value) : undefined
  const title = listed ? fullName(listed) : stage.enemy?.name ?? 'Normal wave'
  return (
    <>
      <button type="button" className="foe-pick" aria-label={`Change the enemy of stage ${stage.id}`} {...button} ref={btn} aria-haspopup="dialog" aria-expanded={open}
        onClick={e => { toggle(); button?.onClick?.(e) }}>{children}</button>
      {open && createPortal(
        <div ref={menu} role="dialog" aria-label={`Enemy for stage ${stage.id}`} className="cone-menu card" style={style} {...keepInside}>
          <div className="cone-head">
            <b className="foe-title" title={title}>{title}</b>
            {!!stage.enemy?.weaknesses?.length && (
              <span className="wk" role="img" aria-label={`Weak to ${stage.enemy.weaknesses.join(', ')}`}>
                {stage.enemy.weaknesses.map(e => <img key={e} src={`/icons/elements/${e}.png`} alt="" />)}
              </span>
            )}
            <button type="button" className="btn small" disabled={value === undefined} onClick={() => onChange(null)}>Reset</button>
          </div>
          <div className="foe-tools">
            {(['elite', 'boss'] as const).map(k => (
              <button key={k} type="button" className={`tab${kind === k ? ' on' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'elite' ? 'Elite' : 'Boss'}</button>
            ))}
            <input type="search" className="search" aria-label="Search enemies" placeholder="Search" value={query} onChange={e => setQuery(e.target.value)} />
          </div>
          <WeakChips label="Show enemies weak to" on={e => e === weak} onClick={e => setWeak(weak === e ? null : e)} />
          {typed && (
            <div className="foe-typed">
              <label>Name <input ref={nameBox} className="search" maxLength={ENEMY_NAME_MAX} placeholder="Unknown enemy" value={typed.name}
                onChange={e => onChange({ ...typed, name: e.target.value })} /></label>
              <div>Weak to <WeakChips label="Its weaknesses" on={e => typed.weaknesses.includes(e)}
                onClick={e => onChange({ ...typed, weaknesses: ELEMENTS.filter(x => (x === e) !== typed.weaknesses.includes(x)) })} /></div>
            </div>
          )}
          <div className="cone-grid foe-grid">
            <button type="button" className="cone" aria-pressed={!!typed} aria-label="Not in the list? Type a name" title="Not in the list? Type a name" onClick={describe}>
              <img src={`/enemies/${UNKNOWN_ICON}`} alt="" draggable={false} />
            </button>
            {found.map(e => (
              <button key={e.id} type="button" className="cone" aria-pressed={!typed && e.icon === stage.enemy?.icon} aria-label={fullName(e)} title={fullName(e)}
                onPointerDown={ev => press.start(ev, fullName(e))} onPointerUp={press.end} onPointerLeave={press.end}
                onClick={() => onChange(e.icon === ownIcon ? null : e.id)}>
                <img src={`/enemies/${e.icon}`} alt="" draggable={false} />
              </button>
            ))}
            {!found.length && <p className="muted">No enemy matches.</p>}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
