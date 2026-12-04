import { useEffect, useState } from 'react'
import { useConfigurationApi } from './api/configuration'

/** Tenant configuration key: whether a customer account is unique per tenant or per site. */
export const CUSTOMER_ACCOUNT_SCOPE_KEY = 'customerAccountScope'

/**
 * Whether the tenant's `customerAccountScope` is exactly `SITE`. `TENANT`, a
 * missing or unreadable key, or any other value is tenant scope (false), also
 * while the setting is loading.
 */
export const useIsSiteAccountScope = () => {
  const { getSingleConfiguration } = useConfigurationApi()
  const [isSiteScope, setIsSiteScope] = useState(false)

  useEffect(() => {
    let current = true
    setIsSiteScope(false)
    getSingleConfiguration(CUSTOMER_ACCOUNT_SCOPE_KEY)
      .then((config) => current && setIsSiteScope(config?.value === 'SITE'))
      .catch((error) =>
        console.error('Error fetching customerAccountScope:', error)
      )
    return () => {
      current = false
    }
  }, [getSingleConfiguration])

  return isSiteScope
}
