/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { listFeatureToggleValuesCall } from '@emporix/api-calls/next'
import { useFeatureTogglesApi } from './featureToggles'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listFeatureToggleValuesCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useFeatureTogglesApi()).result.current
}

describe('useFeatureTogglesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads the toggle values of the host tenant in pages of 1000', async () => {
    const values = [{ code: 'taxes-external-module', isEnabled: true }]
    vi.mocked(listFeatureToggleValuesCall).mockResolvedValue({
      values,
      totalRecords: 1,
    })

    await expect(
      renderApi('tenant-a').getAllFeatureToggleValues()
    ).resolves.toEqual(values)
    expect(listFeatureToggleValuesCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 1000 },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it('rejects without a tenant and sends no request', async () => {
    await expect(renderApi('').getAllFeatureToggleValues()).rejects.toThrow(
      'No tenant'
    )
    expect(listFeatureToggleValuesCall).not.toHaveBeenCalled()
  })
})
