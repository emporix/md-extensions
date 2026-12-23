import { useCallback } from 'react'
import {
  listCustomInstancesCall,
  type CustomInstance,
} from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'

export const useCustomInstancesApi = () => {
  const { tenant } = useDashboardContext()

  /** A few instances of the type, to try a restriction on. */
  const getExampleInstances = useCallback(
    async (type: string): Promise<CustomInstance[]> => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      const { values } = await listCustomInstancesCall(
        type,
        { pageNumber: 1, pageSize: 5 },
        { tenant }
      )
      return values
    },
    [tenant]
  )

  return { getExampleInstances }
}
