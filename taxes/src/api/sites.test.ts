/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { listSitesCall, type Site } from '@emporix/api-calls/next'
import { useSitesApi } from './sites'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listSitesCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useSitesApi()).result.current
}

describe('useSitesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads the sites of the host tenant in one request of up to 1000', async () => {
    const sites = [{ code: 'main', default: true }] as Site[]
    vi.mocked(listSitesCall).mockResolvedValue({
      values: sites,
      totalRecords: 1,
    })

    await expect(renderApi('tenant-a').getSites()).resolves.toEqual(sites)
    expect(listSitesCall).toHaveBeenCalledTimes(1)
    expect(listSitesCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 1000 },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant and sends no request', async () => {
    await expect(renderApi('').getSites()).rejects.toThrow('No tenant')
    expect(listSitesCall).not.toHaveBeenCalled()
  })
})
