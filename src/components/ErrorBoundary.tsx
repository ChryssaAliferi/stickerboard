import { Component, type ReactNode } from 'react'

type State = { hasError: boolean; error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: unknown) {
    console.error('Render error', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-md px-6 py-20 text-center">
          <p className="text-text-muted mb-2 text-sm font-semibold tracking-widest uppercase">
            Something broke
          </p>
          <h1 className="text-text-primary mb-3 text-2xl font-bold">
            We couldn't render this page
          </h1>
          <p className="text-text-secondary mb-6 text-sm">
            {this.state.error?.message ?? 'Unknown error'}
          </p>
          <button
            type="button"
            onClick={() => location.reload()}
            className="rounded-pill bg-surface-inverse text-surface-page px-5 py-2 text-sm font-semibold"
          >
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
