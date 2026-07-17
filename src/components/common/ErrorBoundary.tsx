import { Component, type ReactNode } from 'react'

type Props = {
  fallback: ReactNode
  children: ReactNode
  label?: string
  onError?: () => void
}

type State = { hasError: boolean }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error) {
    if (import.meta.env.DEV) {
      console.warn(`[ErrorBoundary${this.props.label ? `: ${this.props.label}` : ''}]`, error.message)
    }
    this.props.onError?.()
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}
