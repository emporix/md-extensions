import { useCallback } from 'react'
import {
  createProductCall,
  deleteProductCall,
  fetchAll,
  getProductCall,
  getProductTemplateCall,
  listProductTemplatesCall,
  listProductsCall,
  patchProductCall,
  recalculateDynamicVariantsCall,
  upsertProductCall,
  type ListParams,
  type ListProductsParams,
  type PaginatedResponse,
  type ProductCreate,
  type ProductPatch,
  type ProductUpsert,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import {
  Product,
  ProductMetadata,
  ProductTemplate,
  ProductType,
} from '../../models/Category.model'
import { PaginationProps } from '../usePagination'
import { apiPagination } from '../../helpers/apiPagination'
import { usePriceApi } from './prices'
import { useLocalizedValue } from '../useLocalizedValue'
import { Price } from '../../models/Price.model'
import { useDashboardContext } from '../../context/Dashboard.context'
import { fetchAllRecords } from '../../helpers/paginationUtils'
import {
  mapProductToProductRow,
  type ProductRow,
} from '../../helpers/productRow'

/** List params of the product tables; `false` asks for no total count. */
export const toProductListParams = (
  pagination: Partial<PaginationProps>,
  withTotalCount = true
): ListProductsParams => ({
  ...fromDataTableState(pagination),
  ...(withTotalCount ? {} : { withTotalCount: false }),
})

/** List params of the template list, with an optional `_id` filter. */
export const toProductTemplateListParams = (
  pagination: Partial<PaginationProps>,
  id?: string
): ListParams =>
  fromDataTableState(
    id
      ? {
          ...pagination,
          filters: {
            ...pagination.filters,
            _id: { value: id, matchMode: 'equals' },
          },
        }
      : pagination
  )

/** The template with its names joined, as the package root returned it. */
const withFilterName = (template: ProductTemplate): ProductTemplate => ({
  ...template,
  filterName: Object.values(template.name ?? {}).join(','),
})

/**
 * The body of a product update or patch as the package root's writes sent
 * it: a variant without its template, and the metadata without the created
 * and modified dates. The root removed them from the caller's object; this
 * copy leaves the caller's product as it is.
 */
export const toProductWrite = <T extends Partial<Product>>(product: T): T => {
  const body: Partial<Product> = { ...product }
  if (body.productType === ProductType.variant) {
    delete body.template
  }
  if (body.metadata) {
    const metadata: Partial<ProductMetadata> = { ...body.metadata }
    delete metadata.createdAt
    delete metadata.modifiedAt
    body.metadata = metadata as ProductMetadata
  }
  return body as T
}

export const useProductsApi = () => {
  const { tenant } = useDashboardContext()

  const { createEmptyLocalized } = useLocalizedValue()
  const { fetchPricesToMap } = usePriceApi()

  const syncPaginatedProducts = useCallback(
    async (
      paginationParams: Partial<PaginationProps>,
      withTotalCount = true
    ) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const { values, totalRecords } = await listProductsCall(
        toProductListParams(paginationParams, withTotalCount),
        { tenant }
      )
      return {
        data: values as unknown as Product[],
        totalCount: withTotalCount ? totalRecords : 0,
      }
    },
    [tenant]
  )

  const fetchProductTemplates = useCallback(
    async (
      paginationParams: Partial<PaginationProps>,
      id?: string
    ): Promise<PaginatedResponse<ProductTemplate>> => {
      if (!tenant) {
        return Promise.reject('no client')
      }
      const { values, totalRecords } = await listProductTemplatesCall(
        toProductTemplateListParams(paginationParams, id),
        { tenant }
      )
      return {
        values: (values as unknown as ProductTemplate[]).map(withFilterName),
        totalRecords,
      }
    },
    [tenant]
  )

  const syncPaginatedProductsRows = useCallback(
    async (
      paginationParams: Partial<PaginationProps>,
      withTotalCount = true,
      withPrices = true
    ) => {
      const { data, totalCount } = await syncPaginatedProducts(
        paginationParams,
        withTotalCount
      )
      if (data.length === 0) {
        return { data: [], totalCount: 0 }
      }
      let id2price: Map<string, Price> | undefined
      if (withPrices) {
        try {
          id2price = await fetchPricesToMap(data)
        } catch {
          console.error('error while fetchnig prices, no prices fetched')
        }
      }
      const productRows = data.map((product) => {
        if (!product.id) {
          throw new Error('no product id')
        }
        const price = id2price ? id2price.get(product.id) : undefined
        return mapProductToProductRow(
          product,
          Number(price?.tierValues[0]?.priceValue || '0'),
          price?.currency || ''
        )
      })
      return { data: productRows, totalCount }
    },
    [syncPaginatedProducts, fetchPricesToMap]
  )

  /** Every matching product as a table row with its price, for the CSV export. */
  const fetchAllProducts = async (
    initialPagination: Partial<PaginationProps> = apiPagination({
      currentPage: 1,
      rows: 100,
    })
  ): Promise<ProductRow[]> => {
    const fetchPage = async (pagination: Partial<PaginationProps>) => {
      const { data, totalCount } = await syncPaginatedProductsRows(pagination)
      return {
        values: data,
        totalRecords: totalCount,
      }
    }

    return fetchAllRecords(fetchPage, initialPagination)
  }

  /** Every matching product, in pages of `pagination.rows` (100). */
  const getAllProducts = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<Product[]> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return fetchAll(
        listProductsCall,
        toProductListParams({ currentPage: 1, rows: 100, ...pagination }),
        { tenant, retries: 2 }
      ) as unknown as Promise<Product[]>
    },
    [tenant]
  )

  const deleteProduct = useCallback(
    (productId: string, force = false): Promise<void> => {
      if (!tenant) {
        return Promise.reject('no client')
      }
      return deleteProductCall(productId, { force }, { tenant })
    },
    [tenant]
  )

  const getProduct = useCallback(
    async (productId: string) => {
      if (!tenant) {
        return Promise.reject('no client')
      }
      const product = (await getProductCall(productId, undefined, {
        tenant,
      })) as unknown as Product
      const normalized = {
        ...product,
        name: product.name ? product.name : createEmptyLocalized(),
        description: product.description
          ? product.description
          : createEmptyLocalized(),
      } as Product
      if (
        normalized.productType === ProductType.dynamicVariant &&
        normalized.ownVariantAttributes === undefined
      ) {
        normalized.ownVariantAttributes = {}
      }
      return normalized
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tenant]
  )

  /**
   * A variant's own `metadata.overridden` as stored. The plain read returns
   * `null` when the list has no `metadata.*` path (Product Service), so saves
   * that resend the list must start from this one.
   */
  const getOwnOverriddenPaths = useCallback(
    async (productId: string): Promise<string[]> => {
      if (!tenant) {
        return Promise.reject('no client')
      }
      const product = (await getProductCall(
        productId,
        { rawValue: true },
        { tenant }
      )) as unknown as Product
      return product.metadata?.overridden ?? []
    },
    [tenant]
  )

  const patchProduct = useCallback(
    (product: Partial<Product>): Promise<void> => {
      if (!tenant) {
        return Promise.reject('no client')
      }
      return patchProductCall(
        product.id as string,
        toProductWrite(product) as unknown as ProductPatch,
        undefined,
        { tenant }
      )
    },
    [tenant]
  )

  const updateProduct = useCallback(
    async (product: Partial<Product>): Promise<void> => {
      if (!tenant) {
        return Promise.reject('no client')
      }
      await upsertProductCall(
        product.id as string,
        toProductWrite(product) as unknown as ProductUpsert,
        undefined,
        { tenant }
      )
    },
    [tenant]
  )

  /** Creates the product and resolves to its id. */
  const createProduct = useCallback(
    (product: Partial<Product>): Promise<{ id: string }> => {
      if (!tenant) {
        return Promise.reject('no client')
      }
      return createProductCall(product as unknown as ProductCreate, undefined, {
        tenant,
      })
    },
    [tenant]
  )

  const triggerDynamicVariantRecalculation = useCallback(
    (productIds: string[]) => {
      if (!tenant) {
        return Promise.reject('no client')
      }
      return recalculateDynamicVariantsCall({ productIds }, { tenant })
    },
    [tenant]
  )

  const fetchProductTemplate = useCallback(
    async (id: string, version?: number): Promise<ProductTemplate> => {
      if (!tenant) {
        return Promise.reject('No Tenant')
      }
      const template = await getProductTemplateCall(id, { version }, { tenant })
      return withFilterName(template as unknown as ProductTemplate)
    },
    [tenant]
  )

  return {
    fetchAllProducts,
    getAllProducts,
    getProduct,
    getOwnOverriddenPaths,
    patchProduct,
    syncPaginatedProducts,
    deleteProduct,
    updateProduct,
    createProduct,
    syncPaginatedProductsRows,
    fetchProductTemplates,
    fetchProductTemplate,
    triggerDynamicVariantRecalculation,
  }
}
