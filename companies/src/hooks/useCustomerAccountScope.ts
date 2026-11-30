import { useEffect, useState } from 'react'
import { useConfigurationApi } from './api/configuration'

/**
 * Whether the tenant's `customerAccountScope` is exactly `SITE`. `TENANT`, a
 * missing or unreadable key, or any other value is tenant scope (false), also
 * while the setting is loading.
 */
export const useIsSiteAccountScope = () => {
  const { getCustomerAccountScope } = useConfigurationApi()
  const [isSiteScope, setIsSiteScope] = useState(false)

  useEffect(() => {
    let current = true
    setIsSiteScope(false)
    getCustomerAccountScope()
      .then((config) => current && setIsSiteScope(config?.value === 'SITE'))
      .catch((error) =>
        console.error('Error fetching customerAccountScope:', error)
      )
    return () => {
      current = false
    }
  }, [getCustomerAccountScope])

  return isSiteScope
}
