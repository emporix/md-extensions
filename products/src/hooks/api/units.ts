import { useCallback } from 'react'
import { listUnitsCall } from '@emporix/api-calls/next'
import { Unit } from '../../models/Unit.model'
import { useDashboardContext } from '../../context/Dashboard.context'

export interface Response<Type> {
  values: Type[]
  totalRecords: number
}

/** The unit calls the dynamic variant attributes make. */
export const useUnitsApi = () => {
  const { tenant } = useDashboardContext()

  /** One page of the tenant's units, as MD's call read it. */
  const getAllUnits = useCallback(async (): Promise<Response<Unit>> => {
    if (!tenant) {
      return Promise.reject('No tenant provided')
    }
    return listUnitsCall(undefined, { tenant }) as unknown as Promise<
      Response<Unit>
    >
  }, [tenant])

  return { getAllUnits }
}
