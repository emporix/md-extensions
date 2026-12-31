import { useTranslation } from 'react-i18next'

type StatusDotProps = {
  readonly active: boolean
  readonly testId?: string
}

/** A read-only status: a coloured dot and the translated Active / Inactive label. */
const StatusDot = ({ active, testId }: StatusDotProps) => {
  const { t } = useTranslation()
  return (
    <div className="status-dot-indicator" data-testid={testId}>
      <span
        className={`status-dot ${active ? 'status-dot-active' : 'status-dot-inactive'}`}
      ></span>
      <span className="status-label">
        {active ? t('active') : t('inactive')}
      </span>
    </div>
  )
}

export default StatusDot
