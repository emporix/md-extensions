/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { getSegmentCall, listSegmentsCall } from '@emporix/api-calls/next'
import { useSegmentsApi } from './segments'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getSegmentCall: vi.fn(),
  listSegmentsCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useSegmentsApi()).result.current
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

describe('useSegmentsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads one page of segments with the column filter', async () => {
    vi.mocked(listSegmentsCall).mockResolvedValue({
      values: [{ id: 's1' }] as never,
      totalRecords: 3,
    })

    await expect(
      renderApi('tenant-a').getSegments(search('name', 'vip'))
    ).resolves.toEqual({ segments: [{ id: 's1' }], totalRecords: 3 })
    expect(listSegmentsCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 10,
        filters: [{ field: 'name', op: 'contains', value: 'vip' }],
      },
      { tenant: 'tenant-a' }
    )
  })

  it('resolves several segments by id', async () => {
    // The batch fills its page exactly, so fetchAll asks for the next, empty one.
    vi.mocked(listSegmentsCall)
      .mockResolvedValueOnce({
        values: [{ id: 's1' }, { id: 's2' }] as never,
        totalRecords: 2,
      })
      .mockResolvedValueOnce({ values: [], totalRecords: 2 })

    await expect(
      renderApi('tenant-a').getAllSegments(idBatch(['s1', 's2']))
    ).resolves.toHaveLength(2)
    expect(listSegmentsCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 2,
        filters: [{ field: 'id', op: 'in', value: ['s1', 's2'] }],
      },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it("reads one customer's segments, and adds a site code to the query", async () => {
    vi.mocked(listSegmentsCall).mockResolvedValue({
      values: [{ id: 's1' }] as never,
      totalRecords: 1,
    })
    const api = renderApi('tenant-a')

    await api.getAllSegments(undefined, undefined, { customerId: 'C1' })
    await api.getAllSegments(undefined, 'main')

    expect(listSegmentsCall).toHaveBeenNthCalledWith(
      1,
      { pageNumber: 1, pageSize: 100, customerId: 'C1' },
      { tenant: 'tenant-a', retries: 2 }
    )
    expect(listSegmentsCall).toHaveBeenNthCalledWith(
      2,
      { pageNumber: 1, pageSize: 100, q: 'siteCode:main' },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it('reads one segment', async () => {
    vi.mocked(getSegmentCall).mockResolvedValue({ id: 's1' } as never)

    await renderApi('tenant-a').getSegmentById('s1')

    expect(getSegmentCall).toHaveBeenCalledWith('s1', undefined, {
      tenant: 'tenant-a',
    })
  })
})
