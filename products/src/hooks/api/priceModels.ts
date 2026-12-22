import { useCallback } from 'react'
import {
  listPriceModelsCall,
  type PaginatedResponse,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { PriceModel } from '../../models/PriceModel.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** The price model read of the product's prices tab. */
export const usePriceModelsApi = () => {
  const { tenant } = useDashboardContext()

  /** One page of price models; column filters go as query params, as MD's call sent them. */
  const getPriceModelsPaginated = useCallback(
    async (
      pagination: Partial<PaginationProps>
    ): Promise<PaginatedResponse<PriceModel>> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      const { pageNumber, pageSize, sort, filters } =
        fromDataTableState(pagination)
      return listPriceModelsCall(
        { pageNumber, pageSize, sort, filters },
        { tenant }
      ) as unknown as Promise<PaginatedResponse<PriceModel>>
    },
    [tenant]
  )

  return { getPriceModelsPaginated }
}
