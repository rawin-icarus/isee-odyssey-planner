import type { Catalog } from '../../data/types'
import Tip from '../Tip'

interface Props {
  status: { filled: number; total: number; emptySlots: number; unused: string[] }
  problemCount: number
  notOwnedCount: number
  catalog: Catalog
  onShowProblem: () => void
  onClear: () => void
}

export default function StatusStrip({ status, problemCount, notOwnedCount, catalog, onShowProblem, onClear }: Props) {
  const unusedNames = status.unused.map(id => catalog.get(id)?.name ?? id).join(', ')
  return (
    <div className="status-strip card">
      <Tip id="stages-tip" label="How to fill stages">
        Tap a stage to choose its team, or drag a team from the pool onto a stage. To swap one character, drag them onto a character
        on another stage (on a phone, hold first, then drag): only those two stages change.
        Extras (added on the Roster page) work the same way: drag one onto a character, or tap the extra, then the character.
      </Tip>
      <span className={status.filled === status.total ? 'good' : ''}>Stages filled {status.filled}/{status.total}</span>
      <span className={status.emptySlots ? 'warn' : ''}>Empty slots {status.emptySlots}</span>
      <span title={unusedNames || undefined} className={status.unused.length ? 'warn' : ''}>Unused roster {status.unused.length}</span>
      {problemCount > 0 && (
        <button type="button" className="problems" onClick={onShowProblem}>⚠ {problemCount} {problemCount === 1 ? 'problem' : 'problems'}</button>
      )}
      {notOwnedCount > 0 && <span className="not-owned-count">{notOwnedCount} not owned by you</span>}
      <button type="button" className="btn small ghost clear-stages" onClick={onClear}>Clear stages</button>
    </div>
  )
}
