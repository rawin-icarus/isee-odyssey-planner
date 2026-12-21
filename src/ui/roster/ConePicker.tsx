import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { coneIcon, conesOfPath, lightCones } from '../../data/lightcones'
import { PATHS, type Path } from '../../data/types'
import type { Cone } from '../../plan/cones'
import { ConeImage, coneLabel } from '../ConeBadge'
import { useLongPress } from '../useLongPress'
import { keepInside, useMenu } from './useMenu'

interface Props {
  name: string
  path: Path | undefined
  value: Cone | undefined
  onChange: (cone: Cone | null) => void
  /** Left out where the Eidolon can't be changed (a trial version, a character you haven't ticked). */
  eidolon?: { value: number | null | undefined; onChange: (eidolon: number | null) => void; /** Show an "E?" badge while it isn't known. */ askUnknown?: boolean }
  /** Only for a trial character you own: which copy is in the team. */
  copy?: { trial: boolean; onSwitch: (trial: boolean) => void }
}

const withCones = PATHS.filter(p => conesOfPath(p).length)

/** The Eidolon (bottom left) and light cone (bottom right) on a character. Tapping either opens one popup for both. */
export default function ConePicker({ name, path, value, onChange, eidolon, copy }: Props) {
  const own = withCones.find(p => p === path)
  const [shown, setShown] = useState<Path>(own ?? withCones[0])
  const btn = useRef<HTMLButtonElement>(null)
  const eBtn = useRef<HTMLButtonElement>(null)
  const { open, setOpen, menu, style } = useMenu<HTMLDivElement>(btn, `${shown} ${!!eidolon}`, eBtn)
  const press = useLongPress()
  useEffect(() => { if (open) menu.current?.focus({ preventScroll: true }) }, [open, menu])

  const known = value && lightCones.get(value.id)
  const toggle = () => { setShown(own ?? withCones[0]); setOpen(o => !o) }
  const e = eidolon?.value ?? null
  return (
    <>
      {eidolon && (e !== null || eidolon.askUnknown) && (
        <button ref={eBtn} type="button" className={`b b-e pick${e === null ? ' none' : ''}`} aria-haspopup="dialog" aria-expanded={open}
          aria-label={e === null ? 'Set the Eidolon' : `Change Eidolon: E${e}`} title={e === null ? 'Set the Eidolon' : 'Change Eidolon'}
          {...keepInside} onClick={ev => { ev.stopPropagation(); toggle() }}>E{e ?? '?'}</button>
      )}
      <button ref={btn} type="button" className={`b-cone pick${known ? '' : ' none'}`} aria-haspopup="dialog" aria-expanded={open}
        aria-label={known ? `Change light cone: ${coneLabel(value)}` : 'Add a light cone'} title={known ? coneLabel(value) : 'Add a light cone'}
        {...keepInside} onClick={e => { e.stopPropagation(); toggle() }}>
        {known ? <ConeImage cone={value} /> : '+'}
      </button>
      {open && createPortal(
        <div ref={menu} tabIndex={-1} role="dialog" aria-label={`${eidolon ? 'Eidolon and light cone' : 'Light cone'} for ${name}`} className="cone-menu card" style={style} {...keepInside}>
          <div className="cone-head">
            <b>{name}{known && <span> · {known.name}</span>}</b>
            {copy && (
              <span className="cone-copy" role="radiogroup" aria-label={`Which ${name}`}>
                {[false, true].map(trial => (
                  <button key={String(trial)} type="button" role="radio" aria-checked={copy.trial === trial} className={copy.trial === trial ? 'on' : ''}
                    onClick={() => { if (copy.trial !== trial) copy.onSwitch(trial) }}>{trial ? 'Trial' : 'Mine'}</button>
                ))}
              </span>
            )}
          </div>
          {eidolon && (
            <div className="cone-e" role="group" aria-label="Eidolon">
              {[null, 0, 1, 2, 3, 4, 5, 6].map(n => (
                <button key={n} type="button" className="btn small" aria-pressed={e === n} title={n === null ? 'Not known' : undefined}
                  onClick={() => eidolon.onChange(n)}>E{n ?? '?'}</button>
              ))}
            </div>
          )}
          <div className="chips">
            {withCones.map(p => (
              <button key={p} type="button" className={`chip${p === shown ? ' on' : ''}${p === own ? ' own-path' : ''}`} aria-pressed={p === shown}
                aria-label={p === own ? `${p} (${name}'s path)` : p} title={p} onClick={() => setShown(p)}>
                <img src={`/icons/paths/${p}.png`} alt="" />
              </button>
            ))}
          </div>
          <div className="cone-grid">
            {conesOfPath(shown).map(c => (
              <button key={c.id} type="button" className={`cone r${c.rarity}`} aria-pressed={c.id === value?.id} aria-label={`${c.name} · ${c.rarity}★`} title={c.name}
                onPointerDown={e => press.start(e, c.name)} onPointerUp={press.end} onPointerLeave={press.end}
                onClick={() => { if (c.id !== value?.id) onChange({ id: c.id, s: 1 }) }}>
                <img src={coneIcon(c.id)} alt="" draggable={false} />
              </button>
            ))}
          </div>
          <div className="cone-foot">
            {[1, 2, 3, 4, 5].map(s => (
              <button key={s} type="button" className="btn small" disabled={!known} aria-pressed={!!known && value?.s === s}
                onClick={() => value && onChange({ ...value, s })}>S{s}</button>
            ))}
            <button type="button" className="btn small ghost" disabled={!known} onClick={() => onChange(null)}>Remove</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
