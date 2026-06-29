import React from 'react'

interface Props {
  children: React.ReactNode
  /** Custom fallback to render instead of the default error screen. */
  fallback?: React.ReactNode
  /** Label included in the forwarded error message to identify which region caught. */
  region?: string
}

interface State {
  caught: boolean
  err?: Error
}

/**
 * Catches render errors in a React subtree so one broken component can't
 * white-screen the entire app. componentDidCatch forwards the error to the
 * main-process logger via window.panoptly.reportError (OBS-R1, OBS-R3).
 *
 * Wrap the root in main.tsx and key regions (CellTile, Inspector, TableView)
 * so a bad render stays contained to its tile, not the whole window.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { caught: false }

  static getDerivedStateFromError(err: Error): State {
    return { caught: true, err }
  }

  componentDidCatch(err: Error, info: React.ErrorInfo): void {
    const region = this.props.region ?? 'root'
    const msg = `[${region}] ${err.message}`
    const stack = [err.stack ?? '', info.componentStack ?? ''].filter(Boolean).join('\n---\n')
    try {
      window.panoptly.reportError(msg, stack)
    } catch {
      // window.panoptly not available in unit tests or pre-bridge startup
    }
  }

  render(): React.ReactNode {
    if (this.state.caught) {
      return (
        this.props.fallback ?? (
          <div className="error-boundary" role="alert" aria-live="assertive">
            <p>Something went wrong in this area. Please reload the app.</p>
          </div>
        )
      )
    }
    return this.props.children
  }
}
