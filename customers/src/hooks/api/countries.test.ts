/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { listCountriesCall, listRegionsCall } from '@emporix/api-calls/next'
import { useCountriesApi } from './countries'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listCountriesCall: vi.fn(),
  listRegionsCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCountriesApi()).result.current
}

describe('useCountriesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads page 1 of 1000 countries by code, as MD did', async () => {
    const page = { values: [{ code: 'DE' }] as never, totalRecords: 1 }
    vi.mocked(listCountriesCall).mockResolvedValue(page)

    await expect(renderApi('tenant-a').syncAllCountries()).resolves.toBe(page)
    expect(listCountriesCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 1000, sort: 'code:asc' },
      { tenant: 'tenant-a' }
    )
  })

  it('reads 1000 regions by name, then code descending', async () => {
    vi.mocked(listRegionsCall).mockResolvedValue({
      values: [{ code: 'EU' }] as never,
      totalRecords: 1,
    })

    await expect(renderApi('tenant-a').syncAllRegions()).resolves.toEqual([
      { code: 'EU' },
    ])
    expect(listRegionsCall).toHaveBeenCalledWith(
      { pageSize: 1000, sort: 'name,code:desc' },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant', async () => {
    await expect(renderApi('').syncAllCountries()).rejects.toBe('no tenant')
    expect(listCountriesCall).not.toHaveBeenCalled()
  })
})
