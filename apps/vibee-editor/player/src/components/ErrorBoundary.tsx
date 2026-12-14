import React, { Component, type ReactNode } from 'react'
import { postErrorToParent } from '@/lib/embed'

// Inline brand colors to avoid importing @vibee/atoms at top-level
// This prevents circular dependency issues with Jotai atoms
const BRAND_COLORS = {
  green: '#00ff88',
  greenDim: 'rgba(0, 255, 136, 0.12)',
  greenBorder: 'rgba(0, 255, 136, 0.35)',
  red: '#ef4444',
} as const

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: React.ErrorInfo | null
}

class ErrorBoundaryClass extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null }
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
    this.setState({ errorInfo })

    // Inside the game's TRI frame the game hears that the screen is gone, so
    // it can offer a way out instead of waiting for `ready`. A boundary with
    // its own fallback guards one panel, and the page around it lives on.
    // Outside embed this posts nothing.
    if (!this.props.fallback) postErrorToParent('boundary')

    // Auto-reload on chunk load failure (happens after deploy when old chunks are gone)
    const isChunkLoadError =
      error.message.includes('Failed to fetch dynamically imported module') ||
      error.message.includes('Loading chunk') ||
      error.message.includes('ChunkLoadError')

    if (isChunkLoadError) {
      console.log('Chunk load error detected, reloading page...')
      // Small delay to prevent reload loop
      const lastReload = sessionStorage.getItem('chunk-reload-time')
      const now = Date.now()
      if (!lastReload || now - parseInt(lastReload) > 10000) {
        sessionStorage.setItem('chunk-reload-time', now.toString())
        window.location.reload()
      }
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
  }

  handleReload = () => {
    window.location.reload()
  }

  handleClearStorage = () => {
    localStorage.removeItem('vibee-editor-storage-v4')
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        /*
         * THE ERROR REACHES THE PANEL FALLBACK.
         *
         * Before, the fallback was returned as a static ReactNode, and
         * PanelError showed "the panel ran into an error" without the message
         * itself: the owner saw the placeholder but not the cause, and had
         * nothing to go on. If the fallback is an element (which PanelError's
         * is), it receives the error as a prop.
         */
        if (React.isValidElement(this.props.fallback)) {
          return React.cloneElement(
            this.props.fallback as React.ReactElement<{ error?: Error | null }>,
            { error: this.state.error }
          )
        }
        return this.props.fallback
      }

      return (
        <ErrorFallback
          error={this.state.error}
          errorInfo={this.state.errorInfo}
          onReset={this.handleReset}
          onReload={this.handleReload}
          onClearStorage={this.handleClearStorage}
        />
      )
    }

    return this.props.children
  }
}

interface ErrorFallbackProps {
  error: Error | null
  errorInfo: React.ErrorInfo | null
  onReset: () => void
  onReload: () => void
  onClearStorage: () => void
}

/*
 * THE FALLBACK WEARS THE APP'S CLOTHES.
 *
 * Owner, 2026-12-13: "replace this preloader, it doesn't fit the theme" —
 * about the old bee screen (a gradient card, a 🐝, emoji buttons). The app
 * is black with one green accent and the t27 mark; a crash screen is the
 * worst moment to show somebody a different product. Same language as the
 * boot fallback in index.html: the mark, one line, the way forward. No
 * emoji, no gradients, no second brand.
 */
function ErrorFallback({
  error,
  errorInfo,
  onReset,
  onReload,
  onClearStorage,
}: ErrorFallbackProps) {
  const [showDetails, setShowDetails] = React.useState(false)

  const styles = {
    container: {
      minHeight: '100dvh',
      background: '#000000',
      display: 'flex',
      flexDirection: 'column' as const,
      alignItems: 'center',
      justifyContent: 'center',
      gap: '14px',
      padding: '32px',
      textAlign: 'center' as const,
      fontFamily:
        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      color: '#ffffff',
    },
    mark: {
      width: 44,
      height: 44,
      opacity: 0.9,
    },
    title: {
      fontSize: '17px',
      fontWeight: 600,
      margin: 0,
    },
    subtitle: {
      fontSize: '13px',
      color: 'rgba(255, 255, 255, 0.55)',
      margin: 0,
      maxWidth: 320,
      lineHeight: 1.5,
    },
    actions: {
      display: 'flex',
      flexDirection: 'column' as const,
      gap: '10px',
      width: '100%',
      maxWidth: 280,
      marginTop: '8px',
    },
    buttonPrimary: {
      width: '100%',
      minHeight: 44,
      padding: '0 20px',
      background: BRAND_COLORS.green,
      color: '#000000',
      fontWeight: 600,
      fontSize: '14px',
      borderRadius: 10,
      border: 'none',
      cursor: 'pointer',
    },
    buttonGhost: {
      width: '100%',
      minHeight: 44,
      padding: '0 20px',
      background: 'transparent',
      color: '#ffffff',
      fontWeight: 500,
      fontSize: '14px',
      borderRadius: 10,
      border: '1px solid rgba(255, 255, 255, 0.15)',
      cursor: 'pointer',
    },
    buttonDanger: {
      width: '100%',
      minHeight: 44,
      padding: '0 20px',
      background: 'transparent',
      color: BRAND_COLORS.red,
      fontWeight: 500,
      fontSize: '14px',
      borderRadius: 10,
      border: `1px solid ${BRAND_COLORS.red}59`,
      cursor: 'pointer',
    },
    detailsToggle: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      fontSize: '12px',
      color: 'rgba(255, 255, 255, 0.45)',
      background: 'transparent',
      border: 'none',
      cursor: 'pointer',
      padding: '8px',
    },
    detailsBox: {
      width: '100%',
      maxWidth: 420,
      textAlign: 'left' as const,
      marginTop: '4px',
      padding: '12px 14px',
      background: 'rgba(255, 255, 255, 0.04)',
      borderRadius: 10,
      fontSize: '11px',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace',
      color: 'rgba(255, 255, 255, 0.6)',
      maxHeight: '180px',
      overflow: 'auto',
      border: '1px solid rgba(255, 255, 255, 0.08)',
    },
    errorName: {
      color: BRAND_COLORS.red,
      marginBottom: '8px',
      fontWeight: 600,
    },
    footer: {
      marginTop: '12px',
      fontSize: '11px',
      color: 'rgba(255, 255, 255, 0.3)',
    },
  }

  return (
    <div style={styles.container}>
      <img src="/t27-mark.svg" alt="" style={styles.mark} />

      <h2 style={styles.title}>{'Экран не открылся'}</h2>
      <p style={styles.subtitle}>
        {
          'Что-то сломалось на нашей стороне. Данные не потеряны — попробуйте повторить.'
        }
      </p>

      <div style={styles.actions}>
        <button onClick={onReset} style={styles.buttonPrimary}>
          {'Повторить'}
        </button>

        <button onClick={onReload} style={styles.buttonGhost}>
          {'Перезагрузить'}
        </button>

        <button onClick={onClearStorage} style={styles.buttonDanger}>
          {'Сбросить данные и перезагрузить'}
        </button>
      </div>

      <button
        onClick={() => setShowDetails(!showDetails)}
        style={styles.detailsToggle}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          style={{
            transform: showDetails ? 'rotate(90deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
          }}
        >
          <path d="M9 5l7 7-7 7" />
        </svg>
        {showDetails ? 'Скрыть подробности' : 'Показать подробности'}
      </button>

      {showDetails && (
        <div style={styles.detailsBox}>
          <div style={styles.errorName}>
            {error?.name}: {error?.message}
          </div>
          {errorInfo?.componentStack && (
            <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
              {errorInfo.componentStack}
            </pre>
          )}
        </div>
      )}

      <p style={styles.footer}>
        {'Не помогло? '}
        <a
          href="https://telegram.me/vibee_super_agent"
          style={{ color: BRAND_COLORS.green, textDecoration: 'none' }}
        >
          @vibee_super_agent
        </a>
      </p>
    </div>
  )
}

export const ErrorBoundary = ErrorBoundaryClass
