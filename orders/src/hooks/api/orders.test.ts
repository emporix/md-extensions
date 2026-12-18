/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createOrderTransitionCall,
  deleteOrderCall,
  generateShippingNoteCall,
  getApiClient,
  getOrderCall,
  listOrderTransitionsCall,
  listOrdersCall,
  patchOrderCall,
  updateOrderCall,
  updateOrderEntriesCall,
} from '@emporix/api-calls/next'
import {
  sendInvoice,
  sendShippingConfirmation,
} from '@emporix/api-calls/platform'
import { OrderStatus, type Order } from '../../models/Order.model'
import {
  getOrderInvoiceLink,
  toOrderCsvQuery,
  toOrderListParams,
  useOrdersApi,
} from './orders'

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
  createOrderTransitionCall: vi.fn(),
  deleteOrderCall: vi.fn(),
  generateShippingNoteCall: vi.fn(),
  getApiClient: vi.fn(),
  getOrderCall: vi.fn(),
  listOrderTransitionsCall: vi.fn(),
  listOrdersCall: vi.fn(),
  patchOrderCall: vi.fn(),
  updateOrderCall: vi.fn(),
  updateOrderEntriesCall: vi.fn(),
}))

vi.mock('@emporix/api-calls/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/platform')>()),
  sendInvoice: vi.fn(),
  sendShippingConfirmation: vi.fn(),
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

  it('reads one order', async () => {
    vi.mocked(getOrderCall).mockResolvedValue({ id: 'o1' } as never)

    await renderApi('tenant-a').syncOrder('o1')

    expect(getOrderCall).toHaveBeenCalledWith('o1', { tenant: 'tenant-a' })
  })

  it('rejects without an orders viewer permission and sends no request', async () => {
    permissions.granted = false

    await expect(
      renderApi('tenant-a').syncOrders({ currentPage: 1, rows: 10 })
    ).rejects.toThrow('No permissions')
    expect(listOrdersCall).not.toHaveBeenCalled()
  })
})

describe('toOrderListParams', () => {
  it('puts the extra params first in q, then the site, then the table filters', () => {
    expect(
      toOrderListParams('main', search('status', 'CREATED'), {
        id: '(o1,o2)',
      })
    ).toEqual({
      pageNumber: 1,
      pageSize: 10,
      filters: [{ field: 'status', op: 'contains', value: 'CREATED' }],
      q: 'id:(o1,o2) siteCode:main',
    })
  })

  it('sends excludeSuborders as a param of its own, not in q', () => {
    expect(
      toOrderListParams(
        undefined,
        { currentPage: 2, rows: 25 },
        { excludeSuborders: 'true' }
      )
    ).toEqual({ pageNumber: 2, pageSize: 25, excludeSuborders: true })
  })
})

describe('toOrderCsvQuery', () => {
  const range = {
    fromDate: '2026-12-01T00:00:00.000Z',
    toDate: '2026-12-16T00:00:00.000Z',
  }

  it('asks for the orders created in the range, the site unquoted after it', () => {
    expect(toOrderCsvQuery('main', range)).toBe(
      'created:(>="2026-12-01T00:00:00.000Z" AND <="2026-12-16T00:00:00.000Z") siteCode:main'
    )
  })

  it('leaves the site out without one', () => {
    expect(toOrderCsvQuery(undefined, range)).toBe(
      'created:(>="2026-12-01T00:00:00.000Z" AND <="2026-12-16T00:00:00.000Z")'
    )
  })
})

describe('useOrdersApi lists', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    permissions.granted = true
    sites.code = 'main'
    vi.mocked(listOrdersCall).mockResolvedValue({ values: [], totalRecords: 0 })
  })

  it('sends the extra params of the current site list', async () => {
    await renderApi('tenant-a').syncOrders(
      { currentPage: 1, rows: 10 },
      { excludeSuborders: 'true' }
    )

    expect(listOrdersCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 10,
        q: 'siteCode:main',
        excludeSuborders: true,
      },
      { tenant: 'tenant-a' }
    )
  })

  it('lists the orders of every site without the current site', async () => {
    await renderApi('tenant-a').syncOrdersNotSiteSpecific(
      { currentPage: 1, rows: 100 },
      { id: '(s1,s2)' }
    )

    expect(listOrdersCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 100, q: 'id:(s1,s2)' },
      { tenant: 'tenant-a' }
    )
  })

  it('loads every page of the CSV export, 100 orders a page', async () => {
    const page = (from: number, count: number) =>
      Array.from({ length: count }, (_, i) => ({ id: `o${from + i}` }))
    vi.mocked(listOrdersCall)
      .mockResolvedValueOnce({
        values: page(0, 100) as never,
        totalRecords: 150,
      })
      .mockResolvedValueOnce({
        values: page(100, 50) as never,
        totalRecords: 150,
      })

    const orders = await renderApi('tenant-a').syncOrdersToCsv({
      fromDate: 'F',
      toDate: 'T',
    })

    expect(orders).toHaveLength(150)
    expect(vi.mocked(listOrdersCall).mock.calls).toEqual([
      [
        {
          pageNumber: 1,
          pageSize: 100,
          q: 'created:(>="F" AND <="T") siteCode:main',
        },
        { tenant: 'tenant-a' },
      ],
      [
        {
          pageNumber: 2,
          pageSize: 100,
          q: 'created:(>="F" AND <="T") siteCode:main',
        },
        { tenant: 'tenant-a' },
      ],
    ])
  })
})

describe('useOrdersApi writes', () => {
  const order = { id: 'o1', status: OrderStatus.CREATED } as Order

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads the statuses the order can move to', async () => {
    vi.mocked(listOrderTransitionsCall).mockResolvedValue([
      { status: 'CONFIRMED' },
    ])

    await expect(renderApi('tenant-a').getStatusChanges('o1')).resolves.toEqual(
      [{ status: 'CONFIRMED' }]
    )
    expect(listOrderTransitionsCall).toHaveBeenCalledWith('o1', {
      tenant: 'tenant-a',
    })
  })

  it('moves the order to a new status', async () => {
    await renderApi('tenant-a').changeOrderStatus('o1', OrderStatus.CONFIRMED)

    expect(createOrderTransitionCall).toHaveBeenCalledWith(
      'o1',
      { status: 'CONFIRMED' },
      { tenant: 'tenant-a' }
    )
  })

  it('sends new entries without saving them and returns the recalculated order', async () => {
    vi.mocked(updateOrderEntriesCall).mockResolvedValue({ id: 'o1' } as never)
    const entries = { entries: [{ productId: 'p1', quantity: 2 }] }

    await expect(
      renderApi('tenant-a').addEntries('o1', entries)
    ).resolves.toEqual({ id: 'o1' })
    expect(updateOrderEntriesCall).toHaveBeenCalledWith(
      'o1',
      entries,
      undefined,
      { tenant: 'tenant-a' }
    )
  })

  it('puts, patches and deletes the order', async () => {
    const api = renderApi('tenant-a')

    await api.putOrder(order)
    await api.patchOrder('o1', { deliveryWindowId: 'w1' })
    await api.deleteOrder('o1')

    expect(updateOrderCall).toHaveBeenCalledWith('o1', order, undefined, {
      tenant: 'tenant-a',
    })
    expect(patchOrderCall).toHaveBeenCalledWith(
      'o1',
      { deliveryWindowId: 'w1' },
      undefined,
      { tenant: 'tenant-a' }
    )
    expect(deleteOrderCall).toHaveBeenCalledWith('o1', { tenant: 'tenant-a' })
  })

  it('generates the delivery note of the order', async () => {
    const pdf = new Blob(['%PDF'])
    vi.mocked(generateShippingNoteCall).mockResolvedValue(pdf)

    await expect(renderApi('tenant-a').orderDeliveryNote(order)).resolves.toBe(
      pdf
    )
    expect(generateShippingNoteCall).toHaveBeenCalledWith('o1', {
      tenant: 'tenant-a',
    })
  })

  it('sends the shipping confirmation and the invoice of the saved order', async () => {
    const api = renderApi('tenant-a')

    await api.sendShippingConfirmation(order)
    await api.sendInvoice(order)

    expect(sendShippingConfirmation).toHaveBeenCalledWith('o1', {
      tenant: 'tenant-a',
    })
    expect(sendInvoice).toHaveBeenCalledWith('o1', { tenant: 'tenant-a' })
  })

  it('rejects every write without a tenant and sends nothing', async () => {
    const api = renderApi('')

    await expect(
      api.changeOrderStatus('o1', OrderStatus.CONFIRMED)
    ).rejects.toThrow('No tenant')
    await expect(api.putOrder(order)).rejects.toThrow('No tenant')
    await expect(api.sendInvoice(order)).rejects.toThrow('No tenant')
    expect(createOrderTransitionCall).not.toHaveBeenCalled()
    expect(updateOrderCall).not.toHaveBeenCalled()
    expect(sendInvoice).not.toHaveBeenCalled()
  })
})

describe('getOrderInvoiceLink', () => {
  it('requests the invoice document URL with the API client', async () => {
    const get = vi.fn().mockResolvedValue({
      data: { id: 'inv-1', link: 'https://files.example.com/inv-1.pdf' },
    })
    vi.mocked(getApiClient).mockReturnValue({ get } as never)

    await expect(
      getOrderInvoiceLink('https://api.example.com/invoice/doc/inv-1')
    ).resolves.toEqual({
      id: 'inv-1',
      link: 'https://files.example.com/inv-1.pdf',
    })
    expect(get).toHaveBeenCalledWith(
      'https://api.example.com/invoice/doc/inv-1'
    )
  })
})
