import { useCallback } from 'react'
import {
  getLegalEntityCall,
  listLegalEntitiesCall,
} from '@emporix/api-calls/next'
import { listLegalEntitiesWithContacts } from '@emporix/api-calls/platform'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { PaginationProps } from '../../hooks/usePagination'

/** Customer Management calls bound to the host tenant. */
export const useCustomerManagementApi = () => {
  const { tenant } = useDashboardContext()

  /**
   * One page of legal entities. `withContacts` adds each entity's contact
   * assignments, in one more request per entity.
   */
  const getLegalEntities = useCallback(
    (pagination: Partial<PaginationProps>, withContacts = true) => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      const params = fromDataTableState(pagination)
      return withContacts
        ? listLegalEntitiesWithContacts(params, { tenant })
        : listLegalEntitiesCall(params, { tenant })
    },
    [tenant]
  )

  /** One legal entity, without its contacts. */
  const getLegalEntity = useCallback(
    (legalEntityId: string) => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      return getLegalEntityCall(legalEntityId, undefined, { tenant })
    },
    [tenant]
  )

  return { getLegalEntities, getLegalEntity }
}
