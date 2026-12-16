import { useCallback } from 'react'
import {
  fetchAll,
  getProductCall,
  listProductsCall,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { Product } from '../../models/Category.model'

export const useProductsApi = () => {
  const { tenant } = useDashboardContext()

  /** One page of products; a long `q` goes in the body of a search. */
  const syncPaginatedProducts = useCallback(
    async (
      paginationParams: Partial<PaginationProps>,
      withTotalCount = true
    ): Promise<{ data: Product[]; totalCount: number }> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      const { values, totalRecords } = await listProductsCall(
        { ...fromDataTableState(paginationParams), withTotalCount },
        { tenant }
      )
      return {
        data: values as unknown as Product[],
        totalCount: totalRecords,
      }
    },
    [tenant]
  )

  const getProduct = useCallback(
    async (productId: string): Promise<Product> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      const product = (await getProductCall(productId, undefined, {
        tenant,
      })) as unknown as Product
      return { ...product, name: product.name ?? {} }
    },
    [tenant]
  )

  /** Every matching product, in pages of `pagination.rows` (100). */
  const getAllProducts = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<Product[]> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return fetchAll(
        listProductsCall,
        {
          ...fromDataTableState({ currentPage: 1, rows: 100, ...pagination }),
          withTotalCount: true,
        },
        { tenant, retries: 2 }
      ) as unknown as Promise<Product[]>
    },
    [tenant]
  )

  return { syncPaginatedProducts, getProduct, getAllProducts }
}
