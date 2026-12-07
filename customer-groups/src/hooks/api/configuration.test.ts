/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { getConfigurationCall } from '@emporix/api-calls/next'
import { useConfigurationApi } from './configuration'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getConfigurationCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useConfigurationApi()).result.current
}

describe('useConfigurationApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads the restrictions and the sync switch for the host tenant', async () => {
    vi.mocked(getConfigurationCall).mockImplementation(async (key) => ({
      key,
      value: key === 'restrictions' ? ['DE'] : true,
    }))
    const api = renderApi('tenant-a')

    await expect(api.getRestrictions()).resolves.toEqual({
      key: 'restrictions',
      value: ['DE'],
    })
    await expect(api.getSyncBetweenRestrictionsAndSiteCodes()).resolves.toEqual(
      { key: 'enableSyncBetweenRestrictionsAndSiteCodes', value: true }
    )
    expect(getConfigurationCall).toHaveBeenCalledWith('restrictions', {
      tenant: 'tenant-a',
    })
    expect(getConfigurationCall).toHaveBeenCalledWith(
      'enableSyncBetweenRestrictionsAndSiteCodes',
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant and sends no request', async () => {
    await expect(renderApi('').getSingleConfiguration('x')).rejects.toThrow(
      'No tenant'
    )
    expect(getConfigurationCall).not.toHaveBeenCalled()
  })
})
