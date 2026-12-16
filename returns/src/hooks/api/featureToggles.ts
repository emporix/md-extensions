import { useCallback } from 'react'
import {
  fetchAll,
  listFeatureToggleValuesCall,
  type FeatureToggleValue,
} from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'

export type { FeatureToggleValue }

export const useFeatureTogglesApi = () => {
  const { tenant } = useDashboardContext()

  /** Every feature toggle value of the host tenant, in pages of 1000. */
  const getAllFeatureToggleValues = useCallback((): Promise<
    FeatureToggleValue[]
  > => {
    if (!tenant) {
      return Promise.reject(new Error('No tenant'))
    }
    return fetchAll(
      listFeatureToggleValuesCall,
      { pageSize: 1000 },
      { tenant, retries: 2 }
    )
  }, [tenant])

  return { getAllFeatureToggleValues }
}
