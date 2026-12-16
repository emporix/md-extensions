import { useCallback } from 'react'
import { listCurrenciesCall } from '@emporix/api-calls/next'
import { Currency } from '../../models/Currency.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** Lean port of MD `hooks/api/currencies`: the currency list the site form uses. */
export const useCurrenciesApi = () => {
  const { tenant } = useDashboardContext()

  /** Up to 1000 currencies in one request, sorted as MD sorted them. */
  const syncCurrencies = useCallback(async (): Promise<Currency[]> => {
    if (!tenant) {
      return Promise.reject('no tenant')
    }
    const { values } = await listCurrenciesCall(
      { pageSize: 1000, sort: 'name,code:desc' },
      { tenant }
    )
    return values as unknown as Currency[]
  }, [tenant])

  return { syncCurrencies }
}
