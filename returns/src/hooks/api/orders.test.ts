/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { getOrderCall, listOrdersCall } from '@emporix/api-calls/next'
import { useOrdersApi } from './orders'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

const permissions = vi.hoisted(() => ({ granted: true }))
const sites = vi.hoisted(() => ({ code: 'main' as string | undefined }))

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({ hasPermission: () => permissions.granted }),
}))

vi.mock('../../context/SitesProvider', () => ({
  useSites: () => ({
    currentSite: sites.code ? { code: sites.code } : undefined,
  }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getOrderCall: vi.fn(),
  listOrdersCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useOrdersApi()).result.current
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

describe('useOrdersApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads one page of the current site orders, the site first and unquoted in q', async () => {
    permissions.granted = true
    sites.code = 'main'
    vi.mocked(listOrdersCall).mockResolvedValue({
      values: [{ id: 'o1' }] as never,
      totalRecords: 7,
    })

    await expect(
      renderApi('tenant-a').syncOrders(search('id', 'o1'))
    ).resolves.toEqual({ values: [{ id: 'o1' }], totalRecords: 7 })
    expect(listOrdersCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 10,
        filters: [{ field: 'id', op: 'contains', value: 'o1' }],
        q: 'siteCode:main',
      },
      { tenant: 'tenant-a' }
    )
  })

  it('sends no site without a current site', async () => {
    permissions.granted = true
    sites.code = undefined
    vi.mocked(listOrdersCall).mockResolvedValue({ values: [], totalRecords: 0 })

    await renderApi('tenant-a').getAllOrders(idBatch(['o1', 'o2']))

    expect(listOrdersCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 2,
        filters: [{ field: 'id', op: 'in', value: ['o1', 'o2'] }],
      },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it("loads one page of every site's orders for the return wizard, without the site", async () => {
    permissions.granted = true
    sites.code = 'main'
    vi.mocked(listOrdersCall).mockResolvedValue({ values: [], totalRecords: 0 })

    await renderApi('tenant-a').syncOrdersNotSiteSpecific({
      currentPage: 1,
      rows: 10,
      filters: {
        'customer.id': { value: 'C1', matchMode: 'equals' },
        siteCode: { value: 'main', matchMode: 'equals' },
      },
    })

    expect(listOrdersCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 10,
        filters: [
          { field: 'customer.id', op: 'eq', value: 'C1' },
          { field: 'siteCode', op: 'eq', value: 'main' },
        ],
      },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects the all-sites list with an error without the permission or the tenant', async () => {
    permissions.granted = false
    await expect(
      renderApi('tenant-a').syncOrdersNotSiteSpecific({ currentPage: 1 })
    ).rejects.toThrow('No permissions')

    permissions.granted = true
    await expect(
      renderApi('').syncOrdersNotSiteSpecific({ currentPage: 1 })
    ).rejects.toThrow('No tenant')
    expect(listOrdersCall).not.toHaveBeenCalled()
  })

  it('reads one order', async () => {
    vi.mocked(getOrderCall).mockResolvedValue({ id: 'o1' } as never)

    await renderApi('tenant-a').syncOrder('o1')

    expect(getOrderCall).toHaveBeenCalledWith('o1', { tenant: 'tenant-a' })
  })

  it('rejects without an orders viewer permission and sends no request', async () => {
    permissions.granted = false

    await expect(
      renderApi('tenant-a').syncOrders({ currentPage: 1, rows: 10 })
    ).rejects.toBe('No permissions')
    expect(listOrdersCall).not.toHaveBeenCalled()
  })
})
