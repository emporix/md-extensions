/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { getCartCall, searchCartsCall } from '@emporix/api-calls/next'
import { useCartsApi } from './carts'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getCartCall: vi.fn(),
  searchCartsCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCartsApi()).result.current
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

describe('useCartsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('searches carts with the filters as q in the body and the page in the query', async () => {
    vi.mocked(searchCartsCall).mockResolvedValue({
      values: [{ id: 'cart-1' }] as never,
      totalRecords: 12,
    })

    await expect(
      renderApi('tenant-a').searchCarts(search('id', 'cart'))
    ).resolves.toEqual({ carts: [{ id: 'cart-1' }], totalRecords: 12 })
    expect(searchCartsCall).toHaveBeenCalledWith(
      { q: 'id:~(cart)' },
      { pageNumber: 1, pageSize: 10 },
      { tenant: 'tenant-a' }
    )
  })

  it('sends an empty q without filters', async () => {
    vi.mocked(searchCartsCall).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })

    await renderApi('tenant-a').searchCarts({ currentPage: 2, rows: 10 })

    expect(searchCartsCall).toHaveBeenCalledWith(
      { q: '' },
      { pageNumber: 2, pageSize: 10 },
      { tenant: 'tenant-a' }
    )
  })

  it('resolves several carts by id', async () => {
    // The batch fills its page exactly, so fetchAll asks for the next, empty one.
    vi.mocked(searchCartsCall)
      .mockResolvedValueOnce({
        values: [{ id: 'c1' }, { id: 'c2' }] as never,
        totalRecords: 2,
      })
      .mockResolvedValueOnce({ values: [], totalRecords: 2 })

    await expect(
      renderApi('tenant-a').getAllCarts(idBatch(['c1', 'c2']))
    ).resolves.toEqual([{ id: 'c1' }, { id: 'c2' }])
    expect(searchCartsCall).toHaveBeenCalledTimes(2)
    expect(searchCartsCall).toHaveBeenNthCalledWith(
      1,
      { q: 'id:(c1,c2)' },
      { pageNumber: 1, pageSize: 2 },
      { tenant: 'tenant-a' }
    )
  })

  it('reads a cart with its calculation', async () => {
    vi.mocked(getCartCall).mockResolvedValue({ id: 'cart-1' } as never)

    await renderApi('tenant-a').getCartById('cart-1')

    expect(getCartCall).toHaveBeenCalledWith(
      'cart-1',
      { expandCalculation: true },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant and sends no request', async () => {
    await expect(renderApi('').searchCarts({})).rejects.toBe('no config')
    expect(searchCartsCall).not.toHaveBeenCalled()
  })
})
