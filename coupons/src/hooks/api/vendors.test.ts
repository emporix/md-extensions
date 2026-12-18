/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { listVendorsCall, type Vendor } from '@emporix/api-calls/next'
import { useVendorsApi } from './vendors'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listVendorsCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useVendorsApi()).result.current
}

describe('useVendorsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads a page of vendors with the extra params in q', async () => {
    const vendors = {
      values: [{ id: 'v1', name: 'Acme' } as Vendor],
      totalRecords: 1,
    }
    vi.mocked(listVendorsCall).mockResolvedValue(vendors)

    await expect(
      renderApi('tenant-a').getVendors(
        { currentPage: 1, rows: 100 },
        { name: '(~acme)' }
      )
    ).resolves.toBe(vendors)
    expect(listVendorsCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 100, q: 'name:(~acme)' },
      { tenant: 'tenant-a' }
    )
  })

  it('sends no q without extra params', async () => {
    vi.mocked(listVendorsCall).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })

    await renderApi('tenant-a').getVendors({ currentPage: 1, rows: 100 })

    expect(listVendorsCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 100, q: undefined },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant and sends no request', async () => {
    await expect(renderApi('').getVendors({})).rejects.toBe('no config')
    expect(listVendorsCall).not.toHaveBeenCalled()
  })
})
