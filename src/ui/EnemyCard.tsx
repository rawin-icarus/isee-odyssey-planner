import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { ELEMENTS, type Element, type Enemy, type Stage } from '../data/types'
import { StageTypeIcon } from './stages/StageTypeIcon'

export function EnemyIcon({ stage }: { stage: Stage }) {
  if (stage.enemy?.icon) return <img src={`/enemies/${stage.enemy.icon}`} alt="" />
  if (stage.type === 'normal') return <img className="emblem" src="/icons/normal-wave.png" alt="" />
  return <StageTypeIcon type={stage.type} />
}

const ElementIcon = ({ element }: { element: Element }) => <img src={`/icons/elements/${element}.png`} alt={element} />

function Facts({ enemy, unconfirmed }: { enemy: Enemy; unconfirmed: boolean }) {
  const weak = enemy.weaknesses ?? []
  const resist = ELEMENTS.filter(e => enemy.resistances?.[e])
  return (
    <>
      {weak.length > 0 && <span className="foe-fact"><span className="k">Weak</span>{weak.map(e => <ElementIcon key={e} element={e} />)}</span>}
      {resist.length > 0 && (
        <span className="foe-fact"><span className="k">Resist</span>
          {resist.map(e => <span key={e} className="res"><ElementIcon element={e} /> {enemy.resistances![e]}%</span>)}
        </span>
      )}
      {unconfirmed && (weak.length > 0 || resist.length > 0) && <span className="k foe-unsure">Usual values, may differ in this mode</span>}
    </>
  )
}

/** What the card says about a stage's enemy. */
export function EnemyInfo({ stage, unconfirmed, editable }: { stage: Stage; unconfirmed: boolean; /** Custom: a click opens the enemy picker. */ editable?: boolean }) {
  const kind = stage.type === 'normal' ? '' : ` · ${stage.type[0].toUpperCase()}${stage.type.slice(1)}`
  return (
    <>
      <span className={`foe ${stage.type}`}><EnemyIcon stage={stage} /></span>
      <span>
        <span className="k">Stage {stage.id}{kind}</span>
        <b>{stage.enemy?.name ?? 'Normal wave'}</b>
        {stage.enemy && <Facts enemy={stage.enemy} unconfirmed={unconfirmed} />}
        {editable && <span className="foe-change">Click to change</span>}
      </span>
    </>
  )
}

/** Fixed to the window and drawn on the body, so a scrolling or faded parent cannot cut it off or dim it. */
function FloatingCard({ anchor, id, stage, unconfirmed, editable }: { anchor: HTMLElement; id: string; stage: Stage; unconfirmed: boolean; editable?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const a = anchor.getBoundingClientRect()
    const { width, height } = el.getBoundingClientRect()
    const below = a.bottom + 8
    el.style.left = `${Math.max(8, Math.min(a.left + a.width / 2 - width / 2, document.documentElement.clientWidth - width - 8))}px`
    el.style.top = `${below + height > window.innerHeight - 8 && a.top - 8 - height >= 8 ? a.top - 8 - height : below}px`
  }, [anchor])
  return createPortal(<span ref={ref} role="tooltip" id={id} className="foe-card floating"><EnemyInfo stage={stage} unconfirmed={unconfirmed} editable={editable} /></span>, document.body)
}

/**
 * Enemy card for something that already does its own job when clicked: mouse hover or keyboard focus opens it.
 * Spread `anchor` on the element and render `card` next to it.
 */
export function useEnemyCard(stage: Stage, unconfirmed = false, editable = false) {
  const [at, setAt] = useState<HTMLElement | null>(null)
  const pressed = useRef(false)
  const id = `foe-float-${stage.id}`
  useEffect(() => {
    if (!at) return
    const close = () => setAt(null)
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('scroll', close, true)
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => { window.removeEventListener('scroll', close, true); document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc) }
  }, [at])
  return {
    anchor: {
      'aria-describedby': at ? id : undefined,
      // No buttons held: a team being dragged past should not open cards.
      onPointerEnter: (e: ReactPointerEvent<HTMLElement>) => { if (e.pointerType === 'mouse' && e.buttons === 0) setAt(e.currentTarget) },
      onPointerLeave: () => { pressed.current = false; setAt(null) },
      // Focus that comes from a press is not keyboard focus: the press closes the card and does its own job.
      onPointerDown: () => { pressed.current = true },
      onPointerUp: () => { pressed.current = false },
      onFocus: (e: FocusEvent<HTMLElement>) => { if (!pressed.current && e.target.matches(':focus-visible')) setAt(e.currentTarget) },
      onBlur: () => setAt(null),
    },
    card: at && <FloatingCard anchor={at} id={id} stage={stage} unconfirmed={unconfirmed} editable={editable} />,
  }
}
