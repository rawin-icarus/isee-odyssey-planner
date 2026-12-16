interface Props { periodName: string; ownHasRoster: boolean; theirBox?: boolean; onSave: () => void; onLeave: () => void }

export default function SharedBanner({ periodName, ownHasRoster, theirBox = false, onSave, onLeave }: Props) {
  const save = () => {
    if (ownHasRoster && !window.confirm(`Replace your plan for ${periodName}?`)) return
    onSave()
  }
  return (
    <div className="shared-banner" role="region" aria-label="Shared plan">
      <span><b>Viewing a shared plan</b></span>
      <span className="muted">{theirBox
        ? "Showing their characters. Changes here aren't saved."
        : "Changes here aren't saved. Characters you don't own are marked ✕."}</span>
      <button type="button" className="btn primary" onClick={save}>Save as my plan</button>
      <button type="button" className="btn" onClick={onLeave}>Back to my plan</button>
    </div>
  )
}
