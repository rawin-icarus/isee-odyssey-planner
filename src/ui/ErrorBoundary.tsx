import { Component, type ReactNode } from 'react'

/** Without the link that was open, which may be what broke. */
function reload() {
  location.hash = ''
  location.reload()
}

function clearPlansAndReload() {
  if (!confirm('Delete all your saved plans? Your characters stay. This cannot be undone.')) return
  for (const k of Object.keys(localStorage)) if (k.startsWith('iop.plan.')) localStorage.removeItem(k)
  reload()
}

/** Last line of defence: a message instead of a white screen. Deleting plans is the last resort, never the first. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="crash card" role="alert">
        <p>Something went wrong loading the planner.</p>
        <button type="button" className="btn primary" onClick={reload}>Reload</button>
        <p className="muted">Still broken after reloading? A saved plan may be damaged.</p>
        <button type="button" className="btn" onClick={clearPlansAndReload}>Clear saved plans</button>
      </div>
    )
  }
}
