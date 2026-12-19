import { useRef, type HTMLAttributes } from 'react'
import type { Character } from '../data/types'
import { initials } from '../data/preview'
import { useToast } from './Toast'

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
  /** Team box number (1-based) the character is in, shown as a small badge. */
  team?: number
}

export function portraitLabel(id: string, char: Character | undefined, extra: (string | undefined)[] = []) {
  if (!char) return `Unknown character (id ${id})`
  const preview = char.preview ? `Coming in ${char.preview} (preview)` : undefined
  return [`${char.name} · ${char.element} · ${char.path}`, preview, ...extra].filter(Boolean).join(' · ')
}

export default function Portrait(props: PortraitProps) {
  const { id, char, size = 44, children, usesLeft, trial, ownedToo, friend, fortune, fairwind, eidolon, dimmed, usedUp, reason, warning, notOwned, selected, team,
    className, style, ...rest } = props
  const toast = useToast()
  const timer = useRef<number | undefined>(undefined)
  const label = rest['aria-label'] ?? portraitLabel(id, char, [reason, warning, notOwned ? 'Not owned by you' : undefined])
  const cls = ['portrait', usesLeft !== undefined && 'has-uses', dimmed && 'dimmed', usedUp && 'used-up', selected && 'selected',
    !char && 'unknown', className].filter(Boolean).join(' ')

  const startPress = (e: React.PointerEvent) => {
    if (e.pointerType !== 'touch') return
    timer.current = window.setTimeout(() => toast(label), 500)
  }
  const endPress = () => window.clearTimeout(timer.current)

  return (
    <div
      {...rest}
      className={cls}
      style={{ width: size, height: size, ...style }}
      title={label}
      aria-label={label}
      role={rest.role ?? 'img'}
      onPointerDown={e => { startPress(e); rest.onPointerDown?.(e) }}
      onPointerUp={e => { endPress(); rest.onPointerUp?.(e) }}
      onPointerLeave={e => { endPress(); rest.onPointerLeave?.(e) }}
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
      {team !== undefined && <span className="b b-team" aria-hidden>{team}</span>}
      {children}
    </div>
  )
}
