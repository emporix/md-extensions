import { useCallback } from 'react'
import { listTaxesCall } from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginatedResponse, PaginationProps } from '../usePagination'
import { Tax } from '../../models/Taxes.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** Lean port of MD `hooks/api/taxes`: the reads the tax tab and `useCountries` make. */
export const useTaxesApi = () => {
  const { tenant } = useDashboardContext()

  /** One page of taxes; column filters go as query params, as MD's call sent them. */
  const getAllTaxesPaginated = useCallback(
    async (
      pagination: Partial<PaginationProps>
    ): Promise<PaginatedResponse<Tax>> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      const { pageNumber, pageSize, sort, filters } =
        fromDataTableState(pagination)
      const { values, totalRecords } = await listTaxesCall(
        { pageNumber, pageSize, sort, filters },
        { tenant }
      )
      return { values: values as unknown as Tax[], totalRecords }
    },
    [tenant]
  )

  /** Every tax in one page of 9999, as MD's call read them. */
  const getAllTaxesUnpaginated = useCallback(async (): Promise<Tax[]> => {
    if (!tenant) {
      return Promise.reject('No tenant provided')
    }
    const { values } = await listTaxesCall({ pageSize: 9999 }, { tenant })
    return values as unknown as Tax[]
  }, [tenant])

  return { getAllTaxesPaginated, getAllTaxesUnpaginated }
}
