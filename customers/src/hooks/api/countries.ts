import { useCallback } from 'react'
import { listCountriesCall, listRegionsCall } from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { Country } from '../../models/Country.model'
import type { Region } from '../../models/Region.model'

/**
 * Lean port of MD `hooks/api/countries`: the reads `useCountries` makes, with
 * the requests MD's calls sent.
 */
export const useCountriesApi = () => {
  const { tenant } = useDashboardContext()

  /** Every region: one page of 1000, sorted by name, then code descending. */
  const syncAllRegions = useCallback(async (): Promise<Region[]> => {
    if (!tenant) {
      return Promise.reject('no tenant')
    }
    const { values } = await listRegionsCall(
      { pageSize: 1000, sort: 'name,code:desc' },
      { tenant }
    )
    return values as unknown as Region[]
  }, [tenant])

  /** Every country: page 1 of 1000, sorted by code. */
  const syncAllCountries = useCallback(() => {
    if (!tenant) {
      return Promise.reject('no tenant')
    }
    return listCountriesCall(
      { pageNumber: 1, pageSize: 1000, sort: 'code:asc' },
      { tenant }
    ) as Promise<{ values: Country[]; totalRecords: number }>
  }, [tenant])

  return { syncAllCountries, syncAllRegions }
}
