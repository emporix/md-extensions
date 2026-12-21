/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createProductCall,
  deleteProductCall,
  getProductCall,
  getProductTemplateCall,
  listProductTemplatesCall,
  listProductsCall,
  patchProductCall,
  recalculateDynamicVariantsCall,
  upsertProductCall,
} from '@emporix/api-calls/next'
import { ProductType, type Product } from '../../models/Category.model'
import {
  toProductListParams,
  toProductTemplateListParams,
  toProductWrite,
  useProductsApi,
} from './products'

const prices = vi.hoisted(() => ({ fetchPricesToMap: vi.fn() }))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createProductCall: vi.fn(),
  deleteProductCall: vi.fn(),
  getProductCall: vi.fn(),
  getProductTemplateCall: vi.fn(),
  listProductTemplatesCall: vi.fn(),
  listProductsCall: vi.fn(),
  patchProductCall: vi.fn(),
  recalculateDynamicVariantsCall: vi.fn(),
  upsertProductCall: vi.fn(),
}))
vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: 'test-tenant' }),
}))
vi.mock('../useLocalizedValue', () => ({
  useLocalizedValue: () => ({ createEmptyLocalized: () => ({}) }),
}))
vi.mock('./prices', () => ({
  usePriceApi: () => ({ fetchPricesToMap: prices.fetchPricesToMap }),
}))

const tenant = { tenant: 'test-tenant' }

const renderApi = () => renderHook(() => useProductsApi()).result.current

beforeEach(() => {
  vi.clearAllMocks()
})

describe('toProductListParams', () => {
  it('sends the table state, the category scope as an in-list, and the count', () => {
    expect(
      toProductListParams({
        currentPage: 2,
        rows: 25,
        filters: {
          'name.en': { value: 'Shoe', matchMode: 'contains' },
          categoryIds: { value: ['c1', 'c2'], matchMode: 'in' },
        },
      })
    ).toEqual({
      pageNumber: 2,
      pageSize: 25,
      filters: [
        { field: 'name.en', op: 'contains', value: 'Shoe' },
        { field: 'categoryIds', op: 'in', value: ['c1', 'c2'] },
      ],
    })
  })

  it('asks for no count when the caller does not need it', () => {
    expect(toProductListParams({ currentPage: 1, rows: 10 }, false)).toEqual({
      pageNumber: 1,
      pageSize: 10,
      withTotalCount: false,
    })
  })
})

describe('toProductTemplateListParams', () => {
  it('adds the template id as an _id filter', () => {
    expect(
      toProductTemplateListParams({ currentPage: 1, rows: 10 }, 'tpl-1')
    ).toEqual({
      pageNumber: 1,
      pageSize: 10,
      filters: [{ field: '_id', op: 'eq', value: 'tpl-1' }],
    })
  })
})

describe('toProductWrite', () => {
  it('drops the template of a variant and the dates, and leaves the product as it is', () => {
    const product = {
      id: 'p--blue',
      productType: ProductType.variant,
      template: { id: 'tpl', version: 1 },
      metadata: { version: 3, createdAt: 'x', modifiedAt: 'y' },
    } as unknown as Partial<Product>

    expect(toProductWrite(product)).toEqual({
      id: 'p--blue',
      productType: ProductType.variant,
      metadata: { version: 3 },
    })
    expect(product.template).toEqual({ id: 'tpl', version: 1 })
    expect(product.metadata).toEqual({
      version: 3,
      createdAt: 'x',
      modifiedAt: 'y',
    })
  })

  it('keeps the template of a basic product', () => {
    const product = {
      id: 'p',
      productType: ProductType.basic,
      template: { id: 'tpl', version: 1 },
    } as unknown as Partial<Product>

    expect(toProductWrite(product)).toEqual(product)
  })
})

describe('useProductsApi', () => {
  it('loads one page of products with the count', async () => {
    vi.mocked(listProductsCall).mockResolvedValue({
      values: [{ id: 'p1' }] as never,
      totalRecords: 7,
    })

    await expect(
      renderApi().syncPaginatedProducts({ currentPage: 1, rows: 10 })
    ).resolves.toEqual({ data: [{ id: 'p1' }], totalCount: 7 })
    expect(listProductsCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 10 },
      tenant
    )
  })

  it('reports no total when it asked for none', async () => {
    vi.mocked(listProductsCall).mockResolvedValue({
      values: [{ id: 'p1' }] as never,
      totalRecords: 1,
    })

    await expect(
      renderApi().syncPaginatedProducts({ currentPage: 1, rows: 10 }, false)
    ).resolves.toEqual({ data: [{ id: 'p1' }], totalCount: 0 })
  })

  it('builds table rows with the first price of each product', async () => {
    vi.mocked(listProductsCall).mockResolvedValue({
      values: [
        {
          id: 'p1',
          code: 'C1',
          name: { en: 'Shoe' },
          productType: 'BASIC',
          media: [],
        },
      ] as never,
      totalRecords: 1,
    })
    prices.fetchPricesToMap.mockResolvedValue(
      new Map([['p1', { currency: 'EUR', tierValues: [{ priceValue: 12.5 }] }]])
    )

    const { data, totalCount } = await renderApi().syncPaginatedProductsRows({
      currentPage: 1,
      rows: 10,
    })

    expect(totalCount).toBe(1)
    expect(data[0]).toMatchObject({ id: 'p1', name: 'Shoe', price: '€12.50' })
  })

  it('loads every page of matching products in pages of 100', async () => {
    vi.mocked(listProductsCall)
      .mockResolvedValueOnce({
        values: Array.from({ length: 100 }, (_, i) => ({ id: `p${i}` })),
        totalRecords: 101,
      } as never)
      .mockResolvedValueOnce({
        values: [{ id: 'p100' }],
        totalRecords: 101,
      } as never)

    const products = await renderApi().getAllProducts()

    expect(products).toHaveLength(101)
    expect(vi.mocked(listProductsCall).mock.calls.map(([p]) => p)).toEqual([
      { pageNumber: 1, pageSize: 100 },
      { pageNumber: 2, pageSize: 100 },
    ])
  })

  it('writes a variant without its template and dates', async () => {
    const product = {
      id: 'p--blue',
      productType: ProductType.variant,
      template: { id: 'tpl', version: 1 },
      metadata: { version: 3, createdAt: 'x' },
    } as unknown as Partial<Product>

    await renderApi().updateProduct(product)
    await renderApi().patchProduct(product)

    const body = {
      id: 'p--blue',
      productType: ProductType.variant,
      metadata: { version: 3 },
    }
    expect(upsertProductCall).toHaveBeenCalledWith(
      'p--blue',
      body,
      undefined,
      tenant
    )
    expect(patchProductCall).toHaveBeenCalledWith(
      'p--blue',
      body,
      undefined,
      tenant
    )
  })

  it('creates a product and resolves to its id', async () => {
    vi.mocked(createProductCall).mockResolvedValue({ id: 'new' })

    await expect(
      renderApi().createProduct({ code: 'C' } as Partial<Product>)
    ).resolves.toEqual({ id: 'new' })
    expect(createProductCall).toHaveBeenCalledWith(
      { code: 'C' },
      undefined,
      tenant
    )
  })

  it('deletes a product, forced when asked', async () => {
    await renderApi().deleteProduct('p1', true)
    await renderApi().deleteProduct('p2')

    expect(deleteProductCall).toHaveBeenNthCalledWith(
      1,
      'p1',
      { force: true },
      tenant
    )
    expect(deleteProductCall).toHaveBeenNthCalledWith(
      2,
      'p2',
      { force: false },
      tenant
    )
  })

  it('reads templates with their joined names', async () => {
    vi.mocked(listProductTemplatesCall).mockResolvedValue({
      values: [{ id: 'tpl', name: { en: 'Shirt', de: 'Hemd' } }] as never,
      totalRecords: 1,
    })
    vi.mocked(getProductTemplateCall).mockResolvedValue({
      id: 'tpl',
      name: { en: 'Shirt' },
    } as never)

    await expect(
      renderApi().fetchProductTemplates({ currentPage: 1, rows: 10 })
    ).resolves.toEqual({
      values: [
        {
          id: 'tpl',
          name: { en: 'Shirt', de: 'Hemd' },
          filterName: 'Shirt,Hemd',
        },
      ],
      totalRecords: 1,
    })
    await expect(
      renderApi().fetchProductTemplate('tpl', 2)
    ).resolves.toMatchObject({ filterName: 'Shirt' })
    expect(getProductTemplateCall).toHaveBeenCalledWith(
      'tpl',
      { version: 2 },
      tenant
    )
  })

  it('asks for the recalculation of dynamic variants', async () => {
    vi.mocked(recalculateDynamicVariantsCall).mockResolvedValue({
      jobs: [],
      skippedProductIds: ['p1'],
    } as never)

    await renderApi().triggerDynamicVariantRecalculation(['p1'])

    expect(recalculateDynamicVariantsCall).toHaveBeenCalledWith(
      { productIds: ['p1'] },
      tenant
    )
  })
})

describe('useProductsApi getOwnOverriddenPaths', () => {
  it('reads the raw product and returns its own override list', async () => {
    vi.mocked(getProductCall).mockResolvedValue({
      id: 'parent--blue',
      metadata: { overridden: ['description', 'mixins.qa'] },
    } as never)

    const paths = await renderApi().getOwnOverriddenPaths('parent--blue')

    expect(getProductCall).toHaveBeenCalledWith(
      'parent--blue',
      { rawValue: true },
      tenant
    )
    expect(paths).toEqual(['description', 'mixins.qa'])
  })

  it('returns an empty list when the variant has no overrides', async () => {
    vi.mocked(getProductCall).mockResolvedValue({
      id: 'parent--blue',
      metadata: {},
    } as never)

    await expect(
      renderApi().getOwnOverriddenPaths('parent--blue')
    ).resolves.toEqual([])
  })
})
