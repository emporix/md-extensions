/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  getCustomInstanceCall,
  listCustomInstancesCall,
} from '@emporix/api-calls/next'
import { useCustomInstancesApi } from './customInstances'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getCustomInstanceCall: vi.fn(),
  listCustomInstancesCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCustomInstancesApi()).result.current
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

describe('useCustomInstancesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads one page of instances of a custom entity', async () => {
    vi.mocked(listCustomInstancesCall).mockResolvedValue({
      values: [{ id: 'i1' }] as never,
      totalRecords: 1,
    })

    await expect(
      renderApi('tenant-a').getCustomInstances('BRAND', search('name', 'ac'))
    ).resolves.toEqual({ customInstances: [{ id: 'i1' }], totalRecords: 1 })
    expect(listCustomInstancesCall).toHaveBeenCalledWith(
      'BRAND',
      {
        pageNumber: 1,
        pageSize: 10,
        filters: [{ field: 'name', op: 'contains', value: 'ac' }],
      },
      { tenant: 'tenant-a' }
    )
  })

  it('resolves several instances by id', async () => {
    // The batch fills its page exactly, so fetchAll asks for the next, empty one.
    vi.mocked(listCustomInstancesCall)
      .mockResolvedValueOnce({
        values: [{ id: 'i1' }, { id: 'i2' }] as never,
        totalRecords: 2,
      })
      .mockResolvedValueOnce({ values: [], totalRecords: 2 })

    await renderApi('tenant-a').getAllCustomInstances(
      'BRAND',
      idBatch(['i1', 'i2'])
    )

    expect(listCustomInstancesCall).toHaveBeenCalledWith(
      'BRAND',
      {
        pageNumber: 1,
        pageSize: 2,
        filters: [{ field: 'id', op: 'in', value: ['i1', 'i2'] }],
      },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it('reads one instance', async () => {
    vi.mocked(getCustomInstanceCall).mockResolvedValue({ id: 'i1' } as never)

    await renderApi('tenant-a').getCustomInstanceById('BRAND', 'i1')

    expect(getCustomInstanceCall).toHaveBeenCalledWith(
      'BRAND',
      'i1',
      undefined,
      {
        tenant: 'tenant-a',
      }
    )
  })

  it('rejects without a type and sends no request', async () => {
    await expect(renderApi('tenant-a').getCustomInstances('', {})).rejects.toBe(
      'No type provided'
    )
    expect(listCustomInstancesCall).not.toHaveBeenCalled()
  })
})
