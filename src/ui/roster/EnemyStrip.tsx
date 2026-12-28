import { useEffect, useRef, useState, type ComponentProps, type CSSProperties } from 'react'
import type { Stage } from '../../data/types'
import type { CustomEnemies, CustomEnemy } from '../../plan/enemies'
import { EnemyIcon, EnemyInfo } from '../EnemyCard'
import EnemyPicker from '../stages/EnemyPicker'

/** Custom only: what the enemy picker needs. */
interface Edit { ownStages: Stage[]; enemies?: CustomEnemies; onChange: (stageId: string, enemy: CustomEnemy | null) => void }

/** Every stage's enemy in the roster bar. Hover, tap or keyboard focus opens a small card; in Custom a tap opens the enemy picker instead. */
export default function EnemyStrip({ stages, unconfirmed = false, edit }: { stages: Stage[]; unconfirmed?: boolean; edit?: Edit }) {
  // Open card as state, not :hover: iPhones do not focus a tapped button, and hover on touch is unreliable.
  const [open, setOpen] = useState<string | null>(null)
  const strip = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (open === null) return
    const away = (e: PointerEvent) => { if (!strip.current?.contains(e.target as Node)) setOpen(null) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null) }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <ol ref={strip} className="foe-strip" aria-label="Enemies by stage">
      {stages.map((s, i) => {
        const name = s.enemy?.name ?? 'Normal wave'
        const kind = s.type === 'normal' ? '' : s.type
        const tip = `foe-tip-${s.id}`
        const label = `${s.id}: ${name}${kind && `, ${kind}`}`
        const focus: ComponentProps<'button'> = {
          'aria-describedby': tip, onFocus: e => { if (e.target.matches(':focus-visible')) setOpen(s.id) }, onBlur: () => setOpen(null),
        }
        const picture = <><span className={`foe ${s.type}`}><EnemyIcon stage={s} /></span><span className="n">{s.id}</span></>
        return (
          // --at places the card by its stage's position, so the first and last cards stay inside the strip.
          <li key={s.id} className={`${s.type}${open === s.id ? ' open' : ''}`}
            onPointerEnter={e => { if (e.pointerType === 'mouse') setOpen(s.id) }}
            onPointerLeave={e => { if (e.pointerType === 'mouse') setOpen(null) }}
            style={{ '--at': `${(i / Math.max(1, stages.length - 1)) * 100}%` } as CSSProperties}>
            {edit
              ? <EnemyPicker stage={s} ownStages={edit.ownStages} value={edit.enemies?.[s.id]} onChange={e => edit.onChange(s.id, e)}
                  button={{ ...focus, className: 'foe-edit', 'aria-label': `Change the enemy of stage ${label}`, onClick: () => setOpen(null) }}>{picture}</EnemyPicker>
              : <button type="button" {...focus} aria-label={`Stage ${label}`} onClick={() => setOpen(s.id)}>{picture}</button>}
            <span role="tooltip" id={tip} className="foe-card">
              <EnemyInfo stage={s} unconfirmed={unconfirmed} editable={!!edit} />
            </span>
          </li>
        )
      })}
    </ol>
  )
}
