/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createReturnCall,
  deleteReturnCall,
  getReturnCall,
  listReturnsCall,
  patchReturnCall,
  updateReturnCall,
} from '@emporix/api-calls/next'
import type {
  ReturnDetails,
  ReturnForm,
  ReturnUpdateRequest,
} from '../../models/Returns.model'
import { useReturnsApi } from './returns'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createReturnCall: vi.fn(),
  deleteReturnCall: vi.fn(),
  getReturnCall: vi.fn(),
  listReturnsCall: vi.fn(),
  patchReturnCall: vi.fn(),
  updateReturnCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useReturnsApi()).result.current
}

const options = { tenant: 'tenant-a' }

describe('useReturnsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads a page of returns with the table filters, sort and paging', async () => {
    const page = { values: [{ id: 'r1' }], totalRecords: 1 }
    vi.mocked(listReturnsCall).mockResolvedValue(page as never)

    await expect(
      renderApi('tenant-a').getReturns({
        currentPage: 2,
        rows: 10,
        sortField: 'metadata.createdAt',
        sortOrder: -1,
        filters: {
          'requestor.firstName': { value: 'Jo', matchMode: 'contains' },
          siteCode: { value: 'main', matchMode: 'equals' },
        },
      })
    ).resolves.toBe(page)
    expect(listReturnsCall).toHaveBeenCalledWith(
      {
        pageNumber: 2,
        pageSize: 10,
        sort: 'metadata.createdAt:DESC',
        filters: [
          { field: 'requestor.firstName', op: 'contains', value: 'Jo' },
          { field: 'siteCode', op: 'eq', value: 'main' },
        ],
      },
      options
    )
  })

  it('reads one return and deletes several by their ids', async () => {
    vi.mocked(getReturnCall).mockResolvedValue({ id: 'r1' } as never)
    const api = renderApi('tenant-a')

    await expect(api.getReturnsDetails('r1')).resolves.toEqual({ id: 'r1' })
    await api.deleteReturns(['r1', 'r2'])

    expect(getReturnCall).toHaveBeenCalledWith('r1', options)
    expect(deleteReturnCall).toHaveBeenNthCalledWith(1, 'r1', options)
    expect(deleteReturnCall).toHaveBeenNthCalledWith(2, 'r2', options)
  })

  it('creates a return and resolves to its id', async () => {
    vi.mocked(createReturnCall).mockResolvedValue({ id: 'r9' })
    const form = { orders: [], reason: { code: 'DAMAGED' } } as never

    await expect(
      renderApi('tenant-a').createReturn(form as ReturnForm)
    ).resolves.toEqual({ id: 'r9' })
    expect(createReturnCall).toHaveBeenCalledWith(form, options)
  })

  it('puts the return as given, by its id', async () => {
    const details = { id: 'r1', received: true } as unknown as ReturnDetails

    await renderApi('tenant-a').updateReturn(details)

    expect(updateReturnCall).toHaveBeenCalledWith('r1', details, options)
  })

  it('patches a list of operations, and a single one as a list of one', async () => {
    const add = {
      op: 'ADD',
      path: '/mixins/notes',
      value: { text: 'x' },
    } as ReturnUpdateRequest
    const api = renderApi('tenant-a')

    await api.patchReturn('r1', [add])
    await api.patchReturn('r1', add)

    expect(patchReturnCall).toHaveBeenNthCalledWith(1, 'r1', [add], options)
    expect(patchReturnCall).toHaveBeenNthCalledWith(2, 'r1', [add], options)
  })

  it('rejects without a tenant and sends no request', async () => {
    const api = renderApi('')

    await expect(api.getReturns({})).rejects.toThrow('No tenant')
    await expect(api.getReturnsDetails('r1')).rejects.toThrow('No tenant')
    await expect(api.deleteReturns(['r1'])).rejects.toThrow('No tenant')
    expect(listReturnsCall).not.toHaveBeenCalled()
    expect(getReturnCall).not.toHaveBeenCalled()
    expect(deleteReturnCall).not.toHaveBeenCalled()
  })
})
