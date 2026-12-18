import { useCallback } from 'react'
import { listVendorsCall } from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import type { PaginatedResponse, PaginationProps } from '../usePagination'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { Vendor } from '../../models/Vendor.model'

/** Vendor Service calls bound to the host tenant. */
export const useVendorsApi = () => {
  const { tenant } = useDashboardContext()

  /**
   * One page of vendors. Each `params` entry becomes a `key:value` condition in
   * `q`, before the table filters (for example `{ name: '(~acme)' }`).
   */
  const getVendors = useCallback(
    (
      paginationParams: Partial<PaginationProps>,
      params?: Record<string, string>
    ): Promise<PaginatedResponse<Vendor>> => {
      if (!tenant) {
        return Promise.reject('no config')
      }
      const q = params
        ? Object.entries(params)
            .map(([key, value]) => `${key}:${value}`)
            .join(' ')
        : undefined
      return listVendorsCall(
        { ...fromDataTableState(paginationParams), q },
        { tenant }
      ) as Promise<PaginatedResponse<Vendor>>
    },
    [tenant]
  )

  return { getVendors }
}
