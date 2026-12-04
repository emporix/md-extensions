import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import {
  requestorDisplayName,
  type ReturnRequestor,
} from '../helpers/returnWizard.helpers'

/** How the create wizard names the requestor: a customer by name, an anonymous one by email. */
export const useRequestorLabel = () => {
  const { t } = useTranslation()
  return useCallback(
    (requestor: ReturnRequestor) =>
      requestor.kind === 'anonymous'
        ? t('returns.create.anonymousCustomer', { email: requestor.email })
        : requestorDisplayName(requestor),
    [t]
  )
}
