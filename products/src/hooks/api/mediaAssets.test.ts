/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createMediaAssetCall,
  deleteMediaAssetCall,
  downloadMediaAssetCall,
  getMediaAssetCall,
  listMediaAssetsCall,
} from '@emporix/api-calls/next'
import { MediaAccess, MediaRefIdType } from '../../models/Assets.model'
import { useMediaAssets } from './mediaAssets'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createMediaAssetCall: vi.fn(),
  deleteMediaAssetCall: vi.fn(),
  downloadMediaAssetCall: vi.fn(),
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

  it('uploads a file as a public BLOB asset of the given entity', async () => {
    vi.mocked(createMediaAssetCall).mockResolvedValue({ id: 'a1' })
    const file = new File(['x'], 'logo.png', { type: 'image/png' })
    const onUploadProgress = vi.fn()

    await renderApi('tenant-a').uploadFileAsset(file, onUploadProgress, [
      { id: 'brand-1', type: MediaRefIdType.BRAND },
    ])

    expect(createMediaAssetCall).toHaveBeenCalledWith(
      file,
      {
        type: 'BLOB',
        details: { filename: 'logo.png', mimeType: 'image/png' },
        access: 'PUBLIC',
        refIds: [{ id: 'brand-1', type: 'BRAND' }],
      },
      { tenant: 'tenant-a', onUploadProgress }
    )
  })

  it('uploads with the access it is given', async () => {
    vi.mocked(createMediaAssetCall).mockResolvedValue({ id: 'a1' })
    const file = new File(['x'], 'terms.pdf', { type: 'application/pdf' })

    await renderApi('tenant-a').uploadFileAsset(
      file,
      vi.fn(),
      [],
      MediaAccess.PRIVATE
    )

    expect(vi.mocked(createMediaAssetCall).mock.lastCall?.[1].access).toBe(
      'PRIVATE'
    )
  })

  it('deletes an asset and downloads its file', async () => {
    const blob = new Blob(['x'])
    vi.mocked(downloadMediaAssetCall).mockResolvedValue(blob)
    const api = renderApi('tenant-a')

    await api.deleteAsset('a1')
    await expect(api.downloadAssetFile('a2')).resolves.toBe(blob)

    expect(deleteMediaAssetCall).toHaveBeenCalledWith('a1', {
      tenant: 'tenant-a',
    })
    expect(downloadMediaAssetCall).toHaveBeenCalledWith('a2', {
      tenant: 'tenant-a',
    })
  })

  it('rejects without a tenant', async () => {
    const api = renderApi('')
    await expect(api.getAsset('a1')).rejects.toThrow('Missing tenant')
    await expect(api.deleteAsset('a1')).rejects.toThrow('Missing tenant')
    await expect(
      api.uploadFileAsset(new File(['x'], 'a.png'), vi.fn(), [])
    ).rejects.toThrow('Missing tenant')
    expect(getMediaAssetCall).not.toHaveBeenCalled()
    expect(deleteMediaAssetCall).not.toHaveBeenCalled()
    expect(createMediaAssetCall).not.toHaveBeenCalled()
  })
})
