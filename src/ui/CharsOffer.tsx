import { useEffect, useRef } from 'react'
import { diffOwned } from '../import/hoyolab'
import { mergeOwned } from '../import/parseImport'
import type { OwnedMap } from '../plan/storage'

interface Props { owned: OwnedMap | null; incoming: OwnedMap; unknown: number; onSave: (next: OwnedMap) => void; onCancel: () => void }

const chars = (n: number) => `${n} character${n === 1 ? '' : 's'}`

function describe(owned: OwnedMap, incoming: OwnedMap) {
  const { added, removed } = diffOwned(owned, incoming)
  const changed = Object.entries(incoming).filter(([id, e]) => id in owned && e !== null && owned[id] !== e).length
  const have = Object.keys(owned).length
  const extra = removed.length ? `${removed.length} not in the link` : ''
  const same = !added.length && !changed
  const total = Object.keys(incoming).length
  return {
    removed: removed.length, same, have, total,
    title: same ? `This device already has all of these${extra && `, plus ${extra}`}.`
      : `Add ${total === 1 ? 'this' : 'these'} ${chars(total)} to this device?`,
    detail: same || !have ? '' : `You have ${have} ticked here. ${[
      added.length ? `${added.length} new` : '',
      changed ? `${changed} Eidolon change${changed === 1 ? '' : 's'}` : '',
      extra,
    ].filter(Boolean).join(', ')}.`,
  }
}

/** The question a characters link asks. Nothing changes until a button is pressed. */
export function CharsOffer({ owned, incoming, unknown, onSave, onCancel }: Props) {
  const mine = owned ?? {}
  const d = describe(mine, incoming)
  return (
    <div className="chars-offer">
      <b id="chars-title">{d.title}</b>
      {d.detail && <p className="muted">{d.detail}</p>}
      {unknown > 0 && <p className="muted">{unknown} not recognised (newer than our data).</p>}
      <div className="chars-actions">
        {!d.same && (
          <button type="button" className="btn primary" onClick={() => onSave(mergeOwned(mine, incoming))}>
            {d.have ? 'Add and update' : `Add ${chars(d.total)}`}
          </button>
        )}
        {d.removed > 0 && <button type="button" className="btn" onClick={() => onSave(incoming)}>Replace (removes {d.removed})</button>}
        <button type="button" className={d.same ? 'btn primary' : 'btn'} onClick={onCancel}>{d.same ? 'Close' : 'Cancel'}</button>
      </div>
    </div>
  )
}

/** The same question as a pop-up, for a link opened in the browser. */
export function CharsDialog(props: Props) {
  const { onCancel } = props
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.focus() }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onCancel() }}>
      <div ref={ref} tabIndex={-1} className="dialog card chars-dialog" role="dialog" aria-modal="true" aria-labelledby="chars-title">
        <CharsOffer {...props} />
      </div>
    </div>
  )
}
