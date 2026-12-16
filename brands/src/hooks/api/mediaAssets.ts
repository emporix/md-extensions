import { useCallback } from 'react'
import {
  createMediaAssetCall,
  deleteMediaAssetCall,
  downloadMediaAssetCall,
  getMediaAssetCall,
  listMediaAssetsCall,
  type MediaAssetAccess,
} from '@emporix/api-calls/next'
import type { AxiosProgressEvent } from 'axios'
import { MediaAccess, type Asset, type RefId } from '../../models/Assets.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/**
 * Port of MD `hooks/api/mediaAssets`: the calls the media tab and the mixin
 * references use.
 */
export const useMediaAssets = () => {
  // In the remote the tenant comes from the host-provided appState.
  const { tenant } = useDashboardContext()

  /** Uploads `file` as a BLOB asset of `refIds`, with the body MD's call built. */
  const uploadFileAsset = useCallback(
    (
      file: File,
      onUploadProgress: (e: AxiosProgressEvent) => void,
      refIds: RefId[],
      access = MediaAccess.PUBLIC
    ) => {
      if (!tenant) {
        return Promise.reject(new Error('Missing tenant'))
      }
      return createMediaAssetCall(
        file,
        {
          type: 'BLOB',
          details: { filename: file.name, mimeType: file.type },
          access: access as MediaAssetAccess,
          refIds,
        },
        { tenant, onUploadProgress }
      )
    },
    [tenant]
  )

  /** The assets that reference `id`, one page (60) as MD's call read them. */
  const getAllAssetsForId = useCallback(
    async (id: string): Promise<Asset[]> => {
      if (!tenant) {
        return Promise.reject(new Error('Missing tenant'))
      }
      const { values } = await listMediaAssetsCall(
        { q: `refIds.id:${id}` },
        { tenant }
      )
      return values as unknown as Asset[]
    },
    [tenant]
  )

  const deleteAsset = useCallback(
    (assetId: string) => {
      if (!tenant) {
        return Promise.reject(new Error('Missing tenant'))
      }
      return deleteMediaAssetCall(assetId, { tenant })
    },
    [tenant]
  )

  const getAsset = useCallback(
    (assetId: string): Promise<Asset> => {
      if (!tenant) {
        return Promise.reject(new Error('Missing tenant'))
      }
      return getMediaAssetCall(assetId, { tenant }) as unknown as Promise<Asset>
    },
    [tenant]
  )

  /** The file itself, as a Blob. */
  const downloadAssetFile = useCallback(
    (assetId: string) => {
      if (!tenant) {
        return Promise.reject(new Error('Missing tenant'))
      }
      return downloadMediaAssetCall(assetId, { tenant })
    },
    [tenant]
  )

  return {
    uploadFileAsset,
    getAllAssetsForId,
    deleteAsset,
    getAsset,
    downloadAssetFile,
  }
}
