import type { HTMLAttributes, ReactNode } from 'react'
import type { Character } from '../data/types'
import { initials } from '../data/preview'
import type { Cone } from '../plan/cones'
import { ConeImage, coneLabel } from './ConeBadge'
import { useLongPress } from './useLongPress'

export interface PortraitProps extends Omit<HTMLAttributes<HTMLDivElement>, 'id'> {
  id: string
  char: Character | undefined
  size?: 44 | 48 | 32
  usesLeft?: number
  trial?: boolean
  /** On a trial tile: you also own this character. */
  ownedToo?: boolean
  friend?: boolean
  fortune?: boolean
  fairwind?: boolean
  eidolon?: number | null
  dimmed?: boolean
  /** No uses left: lighter dim than `dimmed` (banned), so the face stays recognisable. */
  usedUp?: boolean
  reason?: string
  warning?: string
  notOwned?: boolean
  selected?: boolean
  /** Light cone to show in the corner (view only); it joins the label. */
  cone?: Cone
  /** The light cone button, instead of the view-only picture. */
  conePicker?: ReactNode
}

export function portraitLabel(id: string, char: Character | undefined, extra: (string | undefined)[] = []) {
  if (!char) return `Unknown character (id ${id})`
  const preview = char.preview ? `Coming in ${char.preview} (preview)` : undefined
  return [`${char.name} · ${char.element} · ${char.path}`, preview, ...extra].filter(Boolean).join(' · ')
}

export default function Portrait(props: PortraitProps) {
  const { id, char, size = 44, children, usesLeft, trial, ownedToo, friend, fortune, fairwind, eidolon, dimmed, usedUp, reason, warning, notOwned, selected, cone, conePicker,
    className, style, ...rest } = props
  const press = useLongPress()
  const coneText = coneLabel(cone)
  const label = [rest['aria-label'] ?? portraitLabel(id, char, [reason, warning, notOwned ? 'Not owned by you' : undefined]), coneText].filter(Boolean).join(' · ')
  const cls = ['portrait', usesLeft !== undefined && 'has-uses', dimmed && 'dimmed', usedUp && 'used-up', selected && 'selected',
    (coneText || conePicker) && 'has-cone', !char && 'unknown', className].filter(Boolean).join(' ')

  return (
    <div
      {...rest}
      className={cls}
      style={{ width: size, height: size, ...style }}
      title={label}
      aria-label={label}
      role={rest.role ?? 'img'}
      onPointerDown={e => { press.start(e, label); rest.onPointerDown?.(e) }}
      onPointerUp={e => { press.end(); rest.onPointerUp?.(e) }}
      onPointerLeave={e => { press.end(); rest.onPointerLeave?.(e) }}
    >
      {!char ? <span className="q">?</span>
        : char.icon ? <img src={char.icon} alt="" draggable={false} loading="lazy" />
        : <span className="ini" style={{ fontSize: Math.round(size * 0.34) }} aria-hidden>{initials(char.name)}</span>}
      {char?.preview && !trial && !friend && <span className="b b-pre" aria-hidden>{char.preview}</span>}
      {trial && <span className="b b-t" aria-hidden>T</span>}
      {ownedToo && <span className="b b-own" aria-hidden>Owned</span>}
      {friend && <span className="b b-f" aria-hidden>F</span>}
      {usesLeft !== undefined && <span className={`b b-n${usesLeft <= 0 ? ' zero' : ''}`} aria-hidden>{usesLeft}</span>}
      {eidolon !== undefined && eidolon !== null && <span className="b b-e" aria-hidden>E{eidolon}</span>}
      {(fortune || fairwind) && <span className={`b b-up ${fortune ? 'fortune' : 'fairwind'}`} aria-hidden>▲</span>}
      {warning && <span className="b b-w" aria-hidden>!</span>}
      {notOwned && <span className="b b-o" aria-hidden>✕</span>}
      {conePicker ?? (cone && coneText && <span className="b-cone" aria-hidden><ConeImage cone={cone} /></span>)}
      {children}
    </div>
  )
}
