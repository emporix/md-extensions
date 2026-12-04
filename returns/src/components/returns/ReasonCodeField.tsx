import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Dropdown, InputText } from '@emporix/component-library'

import { toReasonOptions } from '../../helpers/returnReasons.helpers'
import type { ReturnReason } from '../../models/Returns.model'
import styles from './ReasonCodeField.module.scss'

interface ReasonCodeFieldProps {
  readonly reasons: readonly ReturnReason[]
  readonly value?: string
  readonly onChange: (code: string) => void
  readonly label?: string
  readonly error?: string
  readonly readOnly?: boolean
  /** Names the field for screen readers only, e.g. in a table cell under its column header. */
  readonly hideLabel?: boolean
  readonly 'data-testid'?: string
}

/**
 * A reason code: one of the tenant's reasons when a list is configured, free
 * text otherwise. When it cannot be edited, the dropdown is disabled and the
 * text input read-only, so a typed code stays selectable.
 */
const ReasonCodeField = ({
  reasons,
  value,
  onChange,
  label,
  error,
  readOnly = false,
  hideLabel = false,
  'data-testid': testId,
}: ReasonCodeFieldProps) => {
  const { t, i18n } = useTranslation()
  const options = useMemo(
    () => toReasonOptions(reasons, i18n.language, value),
    [reasons, i18n.language, value]
  )

  if (reasons.length === 0) {
    return (
      <InputText
        label={hideLabel ? undefined : label}
        aria-label={hideLabel ? label : undefined}
        error={error}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        readOnly={readOnly}
        data-testid={testId}
      />
    )
  }

  return (
    <Dropdown
      label={label}
      error={error}
      value={value ?? ''}
      options={options}
      // Clearing emits null; the form keeps an empty code, as the text input does.
      onChange={(e) => onChange(typeof e.value === 'string' ? e.value : '')}
      placeholder={t('returns.details.selectReasonCode')}
      filter
      showClear
      clearAriaLabel={t('returns.details.clearReasonCode')}
      disabled={readOnly}
      className={hideLabel ? styles.hiddenLabel : undefined}
      data-testid={testId}
    />
  )
}

export default ReasonCodeField
