import type { Catalog } from '../../data/types'

interface Props {
  status: { filled: number; total: number; emptySlots: number; unused: string[] }
  problemCount: number
  catalog: Catalog
  onShowProblem: () => void
}

export default function StatusStrip({ status, problemCount, catalog, onShowProblem }: Props) {
  const unusedNames = status.unused.map(id => catalog.get(id)?.name ?? id).join(', ')
  return (
    <div className="status-strip card">
      <span className={status.filled === status.total ? 'good' : ''}>Stages filled {status.filled}/{status.total}</span>
      <span className={status.emptySlots ? 'warn' : ''}>Empty slots {status.emptySlots}</span>
      <span title={unusedNames || undefined} className={status.unused.length ? 'warn' : ''}>Unused roster {status.unused.length}</span>
      {problemCount > 0 && (
        <button type="button" className="problems" onClick={onShowProblem}>⚠ {problemCount} {problemCount === 1 ? 'problem' : 'problems'}</button>
      )}
      <span className="hint">Drag a portrait onto a slot, or tap it then tap a slot</span>
    </div>
  )
}
