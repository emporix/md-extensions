import { useCallback } from 'react'
import { getMediaAssetCall, listMediaAssetsCall } from '@emporix/api-calls/next'
import type { Asset } from '../../models/Assets.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** Lean port of MD `hooks/api/mediaAssets`: read calls used by mixin references. */
export const useMediaAssets = () => {
  // In the remote the tenant comes from the host-provided appState.
  const { tenant } = useDashboardContext()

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

  const getAsset = useCallback(
    (assetId: string): Promise<Asset> => {
      if (!tenant) {
        return Promise.reject(new Error('Missing tenant'))
      }
      return getMediaAssetCall(assetId, { tenant }) as unknown as Promise<Asset>
    },
    [tenant]
  )

  return { getAllAssetsForId, getAsset }
}
