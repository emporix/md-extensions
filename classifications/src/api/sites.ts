import { useCallback } from 'react'
import { fetchAll, listSitesCall } from '@emporix/api-calls/next'
import { useDashboardContext } from '../context/Dashboard.context'
import type { Site } from '../models/Site.model'

export const useSitesApi = () => {
  const { tenant } = useDashboardContext()

  /** Every site of the host tenant, in one request of up to 1000 sites. */
  const getSites = useCallback((): Promise<Site[]> => {
    if (tenant) {
      // The API always sends the fields the local model requires
      return fetchAll(listSitesCall, { pageSize: 1000 }, { tenant }) as Promise<
        Site[]
      >
    }
    return Promise.reject(new Error('No tenant'))
  }, [tenant])

  return { getSites }
}
