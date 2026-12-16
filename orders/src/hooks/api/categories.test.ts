/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  getCategoryCall,
  listCategoriesCall,
  listCategoryTreesCall,
} from '@emporix/api-calls/next'
import { CategoryType } from '../../models/Category.model'
import { toCategoryListParams, useCategoriesApi } from './categories'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getCategoryCall: vi.fn(),
  listCategoriesCall: vi.fn(),
  listCategoryTreesCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCategoriesApi()).result.current
}

describe('toCategoryListParams', () => {
  it('sends the column filters in q with the type, and the flags only when true', () => {
    expect(
      toCategoryListParams(
        {
          currentPage: 2,
          rows: 25,
          filters: {
            'localizedName.en': { value: 'Shoe', matchMode: 'contains' },
            id: { value: ['a', 'b'], matchMode: 'equals' },
          },
        },
        CategoryType.STANDARD,
        false,
        true
      )
    ).toEqual({
      pageNumber: 2,
      pageSize: 25,
      filters: [
        { field: 'localizedName.en', op: 'contains', value: 'Shoe' },
        { field: 'id', op: 'in', value: ['a', 'b'] },
      ],
      q: 'type:STANDARD',
      showUnpublished: true,
    })
  })

  it('sends no q without filters or type', () => {
    expect(toCategoryListParams({ currentPage: 1, rows: 10 })).toEqual({
      pageNumber: 1,
      pageSize: 10,
    })
  })
})

describe('useCategoriesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads one page of categories of the host tenant', async () => {
    vi.mocked(listCategoriesCall).mockResolvedValue({
      values: [{ id: 'shoes' }] as never,
      totalRecords: 1,
    })

    await expect(
      renderApi('tenant-a').getCategoriesPaginated(
        { currentPage: 1, rows: 10 },
        CategoryType.STANDARD
      )
    ).resolves.toEqual({ values: [{ id: 'shoes' }], totalRecords: 1 })
    expect(listCategoriesCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 10, q: 'type:STANDARD' },
      { tenant: 'tenant-a' }
    )
  })

  it('loads every page of matching categories in pages of 100', async () => {
    vi.mocked(listCategoriesCall)
      .mockResolvedValueOnce({
        values: Array.from({ length: 100 }, (_, i) => ({ id: `c${i}` })),
        totalRecords: 101,
      } as never)
      .mockResolvedValueOnce({
        values: [{ id: 'c100' }],
        totalRecords: 101,
      } as never)

    const categories = await renderApi('tenant-a').getAllCategories(
      undefined,
      CategoryType.STANDARD
    )

    expect(categories).toHaveLength(101)
    expect(vi.mocked(listCategoriesCall).mock.calls.map(([p]) => p)).toEqual([
      { pageNumber: 1, pageSize: 100, q: 'type:STANDARD' },
      { pageNumber: 2, pageSize: 100, q: 'type:STANDARD' },
    ])
  })

  it('reads a category with its unpublished state', async () => {
    vi.mocked(getCategoryCall).mockResolvedValue({ id: 'shoes' } as never)

    await renderApi('tenant-a').getCategory('shoes')

    expect(getCategoryCall).toHaveBeenCalledWith(
      'shoes',
      { showUnpublished: true },
      { tenant: 'tenant-a' }
    )
  })

  it('loads the standard category trees, unpublished categories included', async () => {
    vi.mocked(listCategoryTreesCall).mockResolvedValue([])

    await renderApi('tenant-a').getCategoryTrees()

    expect(listCategoryTreesCall).toHaveBeenCalledWith(
      { showUnpublished: true, type: 'STANDARD' },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant and sends no request', async () => {
    const api = renderApi('')

    await expect(
      api.getCategoriesPaginated({ currentPage: 1, rows: 10 })
    ).rejects.toBe('No tenant provided')
    await expect(api.getAllCategories()).rejects.toThrow('No tenant provided')
    expect(listCategoriesCall).not.toHaveBeenCalled()
  })
})
