import { useCallback } from 'react'
import { fetchAll, listLegalEntitiesCall } from '@emporix/api-calls/next'
import {
  getLegalEntityWithContacts,
  listLegalEntitiesWithContacts,
} from '@emporix/api-calls/platform'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { PaginationProps } from '../../hooks/usePagination'
import type { LegalEntity } from '../../models/LegalEntity.model'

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

  /**
   * One legal entity with its contact assignments, as MD's call loaded it:
   * the quote's contact person is one of them.
   */
  const getLegalEntity = useCallback(
    (legalEntityId: string) => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      return getLegalEntityWithContacts(legalEntityId, { tenant })
    },
    [tenant]
  )

  /** Every matching legal entity, without contacts, in pages of `pagination.rows` (100). */
  const getAllLegalEntities = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<LegalEntity[]> => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      return fetchAll(
        listLegalEntitiesCall,
        fromDataTableState({ currentPage: 1, rows: 100, ...pagination }),
        { tenant, retries: 2 }
      ) as unknown as Promise<LegalEntity[]>
    },
    [tenant]
  )

  return { getLegalEntities, getLegalEntity, getAllLegalEntities }
}
