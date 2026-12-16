import { Component, type ReactNode } from 'react'

function clearPlansAndReload() {
  for (const k of Object.keys(localStorage)) if (k.startsWith('iop.plan.')) localStorage.removeItem(k)
  location.hash = ''
  location.reload()
}

/** Last line of defence: a one-line message instead of a white screen. Your owned list is kept. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="crash card" role="alert">
        <p>Something went wrong loading the planner.</p>
        <button type="button" className="btn primary" onClick={clearPlansAndReload}>Clear saved plans and reload</button>
      </div>
    )
  }
}
