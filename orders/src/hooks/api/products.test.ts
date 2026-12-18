/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { getProductCall, listProductsCall } from '@emporix/api-calls/next'
import { useProductsApi } from './products'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getProductCall: vi.fn(),
  listProductsCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useProductsApi()).result.current
}

/** The batch the reference selector sends to resolve several ids at once. */
const idBatch = (ids: string[]) => ({
  currentPage: 1,
  rows: Math.min(ids.length, 100),
  filters: { id: { value: ids, matchMode: 'equals' } },
})

const search = (field: string, value: string) => ({
  currentPage: 1,
  rows: 10,
  filters: { [field]: { value, matchMode: 'contains' } },
})

describe('useProductsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads one page of products with the total', async () => {
    vi.mocked(listProductsCall).mockResolvedValue({
      values: [{ id: 'p1' }] as never,
      totalRecords: 40,
    })

    await expect(
      renderApi('tenant-a').syncPaginatedProducts(search('name', 'shoe'))
    ).resolves.toEqual({ data: [{ id: 'p1' }], totalCount: 40 })
    expect(listProductsCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 10,
        filters: [{ field: 'name', op: 'contains', value: 'shoe' }],
        withTotalCount: true,
      },
      { tenant: 'tenant-a' }
    )
  })

  it('resolves several products by id', async () => {
    // The batch fills its page exactly, so fetchAll asks for the next, empty one.
    vi.mocked(listProductsCall)
      .mockResolvedValueOnce({
        values: [{ id: 'p1' }, { id: 'p2' }] as never,
        totalRecords: 2,
      })
      .mockResolvedValueOnce({ values: [], totalRecords: 2 })

    await renderApi('tenant-a').getAllProducts(idBatch(['p1', 'p2']))

    expect(listProductsCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 2,
        filters: [{ field: 'id', op: 'in', value: ['p1', 'p2'] }],
        withTotalCount: true,
      },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it('reads a product and defaults a missing name', async () => {
    vi.mocked(getProductCall).mockResolvedValue({ id: 'p1' } as never)

    await expect(renderApi('tenant-a').getProduct('p1')).resolves.toEqual({
      id: 'p1',
      name: {},
    })
    expect(getProductCall).toHaveBeenCalledWith('p1', undefined, {
      tenant: 'tenant-a',
    })
  })
})
