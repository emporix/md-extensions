import { useMemo } from 'react'
import {
  createCatalogCall,
  deleteCatalogCall,
  getCatalogCall,
  listCatalogsCall,
  upsertCatalogCall,
  type CatalogCreate,
  type CatalogUpsert,
  type PaginatedResponse,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { PaginationProps } from '../usePagination'
import type { Catalog } from '../../models/Catalog.model'

/** The PUT body: the catalog without its read-only `status`, as MD sent it. */
const toUpsertBody = (catalog: Catalog): CatalogUpsert => {
  const body: Partial<Catalog> = { ...catalog }
  delete body.status
  return body as CatalogUpsert
}

/**
 * Catalog calls bound to the host tenant. The calls encode the id in the
 * path. The column filters go as query params, as before.
 */
export const useCatalogsApi = () => {
  const { tenant } = useDashboardContext()

  return useMemo(() => {
    const options = { tenant }
    return {
      /** One page; forwards sort, paging and the column filters as query params. */
      getCatalogsPage: (params: Partial<PaginationProps>) =>
        listCatalogsCall(fromDataTableState(params), options) as Promise<
          PaginatedResponse<Catalog>
        >,
      getCatalog: (id: string) =>
        getCatalogCall(id, options) as Promise<Catalog>,
      /** Resolves to the new catalog's id. */
      createCatalog: async (catalog: Catalog): Promise<string> => {
        const { id } = await createCatalogCall(
          catalog as CatalogCreate,
          options
        )
        return id
      },
      /** Resolves to true when the PUT created the catalog. */
      updateCatalog: async (catalog: Catalog): Promise<boolean> =>
        (await upsertCatalogCall(
          catalog.id,
          toUpsertBody(catalog),
          options
        )) !== undefined,
      deleteCatalog: (id: string) => deleteCatalogCall(id, options),
    }
  }, [tenant])
}
