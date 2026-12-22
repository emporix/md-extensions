import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

type ReadOnlyFormProps = {
  readonly id: string
  readonly readOnly: boolean
  readonly children: ReactNode
}

/**
 * Wraps a detail form. Read-only disables every native control at once
 * (fieldset `disabled`); the CSS blocks the PrimeReact widgets that are not
 * native controls.
 */
const ReadOnlyForm = ({ id, readOnly, children }: ReadOnlyFormProps) => {
  const { t } = useTranslation()
  return (
    <fieldset
      className="ai-read-only-form"
      disabled={readOnly}
      data-testid={`${id}-form`}
    >
      {readOnly && (
        <p className="ai-read-only-notice" role="note">
          <i className="pi pi-lock" aria-hidden />
          {t('read_only_manage_scope_required')}
        </p>
      )}
      {children}
    </fieldset>
  )
}

export default ReadOnlyForm
