import { useTranslation } from 'react-i18next'

type ListStatusProps = {
  readonly enabled: boolean
  readonly testId?: string
}

/**
 * A list table's read-only status: the green or red dot the detail pages used to show, with the
 * translated Active / Inactive label. The switch that changes it sits in the row actions.
 */
const ListStatus = ({ enabled, testId }: ListStatusProps) => {
  const { t } = useTranslation()
  return (
    <span className="ai-list-status" data-testid={testId}>
      <span
        className={`ai-list-status-dot ${enabled ? 'ai-list-status-dot--enabled' : 'ai-list-status-dot--disabled'}`}
        aria-hidden="true"
      />
      <span className="ai-list-status-label">
        {enabled ? t('active') : t('inactive')}
      </span>
    </span>
  )
}

export default ListStatus
