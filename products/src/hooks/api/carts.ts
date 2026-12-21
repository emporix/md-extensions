import { useCallback } from 'react'
import {
  buildQ,
  fetchAll,
  getCartCall,
  searchCartsCall,
  type SearchCartsParams,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { Cart } from '../../models/Cart.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/**
 * The cart search takes its filters as `q` in the body, '' without filters,
 * and the page in the query.
 */
const toCartSearch = (pagination: Partial<PaginationProps>) => {
  const { filters, q, ...page } = fromDataTableState(pagination)
  return { search: { q: buildQ(filters, q) ?? '' }, page }
}

/** Lean port of MD `hooks/api/carts`: only the calls the mixins reference selector uses. */
export const useCartsApi = () => {
  const { tenant } = useDashboardContext()

  const searchCarts = useCallback(
    async (
      paginationParams: Partial<PaginationProps>
    ): Promise<{ carts: Cart[]; totalRecords: number }> => {
      if (!tenant) {
        return Promise.reject('no config')
      }
      const { search, page } = toCartSearch(paginationParams)
      const { values, totalRecords } = await searchCartsCall(search, page, {
        tenant,
      })
      return { carts: values as unknown as Cart[], totalRecords }
    },
    [tenant]
  )

  /** The cart with its calculation, as MD's call asked for it. */
  const getCartById = useCallback(
    (id: string): Promise<Cart> => {
      if (!tenant) {
        return Promise.reject('no config')
      }
      return getCartCall(
        id,
        { expandCalculation: true },
        { tenant }
      ) as unknown as Promise<Cart>
    },
    [tenant]
  )

  /** Every matching cart, in pages of `pagination.rows` (100). */
  const getAllCarts = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<Cart[]> => {
      if (!tenant) {
        return Promise.reject('no config')
      }
      const { search, page } = toCartSearch({
        currentPage: 1,
        rows: 100,
        ...pagination,
      })
      return fetchAll(
        (params: SearchCartsParams, options) =>
          searchCartsCall(search, params, options),
        page,
        { tenant }
      ) as unknown as Promise<Cart[]>
    },
    [tenant]
  )

  return { searchCarts, getAllCarts, getCartById }
}
