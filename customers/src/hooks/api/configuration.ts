import { useCallback } from 'react'
import { getConfigurationCall } from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'
import { CUSTOMER_ACCOUNT_SCOPE_KEY } from '../../helpers/customerForm.helpers'

/** Configuration Service reads bound to the host tenant. */
export const useConfigurationApi = () => {
  const { tenant } = useDashboardContext()

  /** The configuration under `key`; rejects with the API's 404 when unset. */
  const getSingleConfiguration = useCallback(
    (key: string) => {
      if (tenant) {
        return getConfigurationCall(key, { tenant })
      } else {
        return Promise.reject(new Error('No tenant'))
      }
    },
    [tenant]
  )

  const getRestrictions = useCallback(
    () => getSingleConfiguration('restrictions'),
    [getSingleConfiguration]
  )

  const getSyncBetweenRestrictionsAndSiteCodes = useCallback(
    () => getSingleConfiguration('enableSyncBetweenRestrictionsAndSiteCodes'),
    [getSingleConfiguration]
  )

  const getCustomerAccountScope = useCallback(
    () => getSingleConfiguration(CUSTOMER_ACCOUNT_SCOPE_KEY),
    [getSingleConfiguration]
  )

  return {
    getSingleConfiguration,
    getRestrictions,
    getSyncBetweenRestrictionsAndSiteCodes,
    getCustomerAccountScope,
  }
}
