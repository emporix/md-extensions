import { useMemo } from 'react'
import {
  createBrandCall,
  deleteBrandCall,
  getBrandCall,
  listBrandsCall,
  updateBrandCall,
  type BrandCreate,
  type BrandUpdate,
  type PaginatedResponse,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { PaginationProps } from '../usePagination'
import type { Brand } from '../../models/Brand.model'

/**
 * Brand calls bound to the host tenant. Writes go without Content-Language,
 * as before: name and description are plain strings, which the service stores
 * in the tenant's default language. Saves send the loaded brand back with its
 * mixins, because PUT replaces them.
 */
export const useBrandsApi = () => {
  const { tenant } = useDashboardContext()

  return useMemo(() => {
    const options = { tenant }
    return {
      /** One page; the column filters go in `q`. */
      getBrands: (params: Partial<PaginationProps>) =>
        listBrandsCall(fromDataTableState(params), options) as Promise<
          PaginatedResponse<Brand>
        >,
      getBrand: (id: string) => getBrandCall(id, options) as Promise<Brand>,
      createBrand: (brand: Brand) =>
        createBrandCall(brand as BrandCreate, options) as Promise<Brand>,
      updateBrand: (brand: Brand) =>
        updateBrandCall(
          brand.id as string,
          brand as BrandUpdate,
          options
        ) as Promise<Brand>,
      deleteBrand: (brand: Brand) =>
        deleteBrandCall(brand.id as string, options),
    }
  }, [tenant])
}
