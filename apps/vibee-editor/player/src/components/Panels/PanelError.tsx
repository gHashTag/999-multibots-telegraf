import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import './PanelError.css'

interface PanelErrorProps {
  onRetry?: () => void
  title?: string
  /*
   * The cause from ErrorBoundary. Shown as text in DEV: a placeholder without
   * a message reads as "the panel broke for no reason", and a developer needs
   * a string that says what to fix. Not shown in production — internals stay
   * inside.
   */
  error?: Error | null
}

export function PanelError({ onRetry, title, error }: PanelErrorProps) {
  const { t } = useLanguage()

  const handleRetry = () => {
    if (onRetry) {
      onRetry()
    } else {
      window.location.reload()
    }
  }

  return (
    <div className="panel-error">
      <div className="panel-error__icon">
        <AlertTriangle size={32} />
      </div>
      <h3 className="panel-error__title">
        {title || t('error.panel_crashed')}
      </h3>
      <p className="panel-error__desc">{t('error.panel_desc')}</p>
      {import.meta.env.DEV && error && (
        <p className="panel-error__cause">{error.message}</p>
      )}
      <button className="panel-error__btn" onClick={handleRetry}>
        <RefreshCw size={16} />
        <span>{t('error.retry')}</span>
      </button>
    </div>
  )
}
