import { useCallback } from 'react'
import {
  fetchAll,
  listCustomEntitiesCall,
  type CustomEntity,
} from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'

export const useCustomEntitiesApi = () => {
  const { tenant } = useDashboardContext()

  /** Every custom entity type of the host tenant, in pages of 100. */
  const getAllCustomEntities = useCallback((): Promise<CustomEntity[]> => {
    if (!tenant) {
      return Promise.reject(new Error('No tenant'))
    }
    return fetchAll(
      listCustomEntitiesCall,
      { pageSize: 100 },
      { tenant, retries: 2 }
    )
  }, [tenant])

  return { getAllCustomEntities }
}
