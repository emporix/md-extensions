import { useCallback } from 'react'
import { listTaxesCall } from '@emporix/api-calls/next'
import { Tax } from '../../models/Taxes.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** Lean port of MD `hooks/api/taxes`: the read `useCountries` makes. */
export const useTaxesApi = () => {
  const { tenant } = useDashboardContext()

  /** Every tax in one page of 9999, as MD's call read them. */
  const getAllTaxesUnpaginated = useCallback(async (): Promise<Tax[]> => {
    if (!tenant) {
      return Promise.reject('No tenant provided')
    }
    const { values } = await listTaxesCall({ pageSize: 9999 }, { tenant })
    return values as unknown as Tax[]
  }, [tenant])

  return { getAllTaxesUnpaginated }
}
