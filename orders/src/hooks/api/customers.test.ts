/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { getCustomerCall, listCustomersCall } from '@emporix/api-calls/next'
import { useCustomerApi } from './customers'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

const permissions = vi.hoisted(() => ({ granted: true }))

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({ hasPermission: () => permissions.granted }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getCustomerCall: vi.fn(),
  listCustomersCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCustomerApi()).result.current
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

describe('useCustomerApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('searches customers with each filter as a substring, then the customer type', async () => {
    permissions.granted = true
    vi.mocked(listCustomersCall).mockResolvedValue({
      values: [{ id: 'c1' }] as never,
      totalRecords: 5,
    })

    await expect(
      renderApi('tenant-a').syncCustomers(search('firstName', 'Jo'))
    ).resolves.toEqual({ values: [{ id: 'c1' }], totalRecords: 5 })
    expect(listCustomersCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 10,
        q: 'firstName:~(Jo) type:("CUSTOMER" OR missing)',
        expand: 'mixin:*',
      },
      { tenant: 'tenant-a' }
    )
  })

  it('resolves an id batch with an in-list of the ids', async () => {
    permissions.granted = true
    const customers = [{ id: 'c1' }, { id: 'c-2' }] as never[]
    vi.mocked(listCustomersCall)
      .mockResolvedValueOnce({ values: customers, totalRecords: 2 })
      .mockResolvedValueOnce({ values: [], totalRecords: 2 })

    await expect(
      renderApi('tenant-a').getAllCustomers(idBatch(['c1', '', 'c-2']))
    ).resolves.toEqual(customers)
    expect(listCustomersCall).toHaveBeenNthCalledWith(
      1,
      {
        pageNumber: 1,
        pageSize: 3,
        q: 'id:(c1,c-2) type:("CUSTOMER" OR missing)',
        expand: 'mixin:*',
      },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it('sends only the customer type without filters', async () => {
    permissions.granted = true
    vi.mocked(listCustomersCall).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })

    await renderApi('tenant-a').syncCustomers({ currentPage: 1, rows: 10 })

    expect(vi.mocked(listCustomersCall).mock.lastCall?.[0]?.q).toBe(
      'type:("CUSTOMER" OR missing)'
    )
  })

  it('reads a customer with addresses and mixins', async () => {
    vi.mocked(getCustomerCall).mockResolvedValue({ id: 'c1' } as never)

    await renderApi('tenant-a').syncCustomer('c1')

    expect(getCustomerCall).toHaveBeenCalledWith(
      'c1',
      { expand: 'addresses,mixin:*' },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without the customers viewer permission and sends no request', async () => {
    permissions.granted = false

    await expect(
      renderApi('tenant-a').syncCustomers({ currentPage: 1, rows: 10 })
    ).rejects.toThrow('No permissions')
    expect(listCustomersCall).not.toHaveBeenCalled()
  })
})
