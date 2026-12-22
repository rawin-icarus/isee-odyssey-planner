import { useEffect } from 'react'
import { catalog } from '../data/catalog'
import { countCharacters } from '../data/multiPath'
import { diffOwned } from '../import/hoyolab'
import { mergeOwned } from '../import/parseImport'
import { mergeCones, sameCone, type ConeMap } from '../plan/cones'
import type { OwnedMap } from '../plan/storage'
import { useModal } from './useModal'

interface Props {
  owned: OwnedMap | null; incoming: OwnedMap; unknown: number
  /** Your light cones, and the link's (missing = the link says nothing about them). */
  cones?: ConeMap; incomingCones?: ConeMap
  onSave: (next: OwnedMap, cones?: ConeMap) => void; onCancel: () => void
}

const chars = (n: number) => `${n} character${n === 1 ? '' : 's'}`

function describe(owned: OwnedMap, incoming: OwnedMap, cones: ConeMap, incomingCones?: ConeMap) {
  const { added, removed } = diffOwned(owned, incoming)
  const changed = Object.entries(incoming).filter(([id, e]) => id in owned && e !== null && owned[id] !== e).length
  const conesChanged = incomingCones ? Object.keys(incoming).filter(id => id in owned && !sameCone(cones[id], incomingCones[id])).length : 0
  const have = countCharacters(Object.keys(owned), catalog)
  const extra = removed.length ? `${removed.length} not in the link` : ''
  const same = !added.length && !changed && !conesChanged
  const total = countCharacters(Object.keys(incoming), catalog)
  return {
    removed: removed.length, same, have, total,
    title: same ? `This device already has all of these${extra && `, plus ${extra}`}.`
      : `Add ${total === 1 ? 'this' : 'these'} ${chars(total)} to this device?`,
    detail: same || !have ? '' : `You have ${have} ticked here. ${[
      added.length ? `${added.length} new` : '',
      changed ? `${changed} Eidolon change${changed === 1 ? '' : 's'}` : '',
      conesChanged ? `${conesChanged} light cone change${conesChanged === 1 ? '' : 's'}` : '',
      extra,
    ].filter(Boolean).join(', ')}.`,
  }
}

/** The question a characters link asks. Nothing changes until a button is pressed. */
export function CharsOffer({ owned, incoming, unknown, cones = {}, incomingCones, onSave, onCancel }: Props) {
  const mine = owned ?? {}
  const d = describe(mine, incoming, cones, incomingCones)
  const save = (next: OwnedMap, nextCones?: ConeMap) => (nextCones ? onSave(next, nextCones) : onSave(next))
  return (
    <div className="chars-offer">
      <b id="chars-title">{d.title}</b>
      {d.detail && <p className="muted">{d.detail}</p>}
      {unknown > 0 && <p className="muted">{unknown} not recognised (newer than our data).</p>}
      <div className="chars-actions">
        {!d.same && (
          <button type="button" className="btn primary" onClick={() => save(mergeOwned(mine, incoming), incomingCones && mergeCones(cones, incomingCones, Object.keys(incoming)))}>
            {d.have ? 'Add and update' : `Add ${chars(d.total)}`}
          </button>
        )}
        {d.removed > 0 && <button type="button" className="btn" onClick={() => save(incoming, incomingCones)}>Replace (removes {d.removed})</button>}
        <button type="button" className={d.same ? 'btn primary' : 'btn'} onClick={onCancel}>{d.same ? 'Close' : 'Cancel'}</button>
      </div>
    </div>
  )
}

/** The same question as a pop-up, for a link opened in the browser. */
export function CharsDialog(props: Props) {
  const { onCancel } = props
  const overlay = useModal()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  return (
    <div ref={overlay} className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onCancel() }}>
      <div tabIndex={-1} className="dialog card chars-dialog" role="dialog" aria-modal="true" aria-labelledby="chars-title">
        <CharsOffer {...props} />
      </div>
    </div>
  )
}
