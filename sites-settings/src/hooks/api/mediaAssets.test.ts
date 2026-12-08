/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { getMediaAssetCall, listMediaAssetsCall } from '@emporix/api-calls/next'
import { useMediaAssets } from './mediaAssets'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getMediaAssetCall: vi.fn(),
  listMediaAssetsCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useMediaAssets()).result.current
}

describe('useMediaAssets', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads one page of the assets that reference an id', async () => {
    vi.mocked(listMediaAssetsCall).mockResolvedValue({
      values: [{ id: 'a1' }] as never,
      totalRecords: 1,
    })

    await expect(
      renderApi('tenant-a').getAllAssetsForId('prod-1')
    ).resolves.toEqual([{ id: 'a1' }])
    expect(listMediaAssetsCall).toHaveBeenCalledTimes(1)
    expect(listMediaAssetsCall).toHaveBeenCalledWith(
      { q: 'refIds.id:prod-1' },
      { tenant: 'tenant-a' }
    )
  })

  it('reads one asset', async () => {
    vi.mocked(getMediaAssetCall).mockResolvedValue({ id: 'a1' } as never)

    await renderApi('tenant-a').getAsset('a1')

    expect(getMediaAssetCall).toHaveBeenCalledWith('a1', { tenant: 'tenant-a' })
  })

  it('rejects without a tenant', async () => {
    await expect(renderApi('').getAsset('a1')).rejects.toThrow('Missing tenant')
    expect(getMediaAssetCall).not.toHaveBeenCalled()
  })
})
