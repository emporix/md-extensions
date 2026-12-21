import { useCallback } from 'react'
import { listBrandsCall, type PaginatedResponse } from '@emporix/api-calls/next'
import { Brand } from '../../models/Brand.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** The brand read of the product form. */
export const useBrandsApi = () => {
  const { tenant } = useDashboardContext()

  /** One page of brands, as MD's call read it. */
  const getBrands = useCallback((): Promise<PaginatedResponse<Brand>> => {
    if (!tenant) {
      return Promise.reject('No tenant provided')
    }
    return listBrandsCall(undefined, { tenant }) as unknown as Promise<
      PaginatedResponse<Brand>
    >
  }, [tenant])

  return { getBrands }
}
