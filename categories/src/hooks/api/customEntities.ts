import { useCallback } from 'react'
import { fetchAll, listCustomEntitiesCall } from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { CustomEntity } from '../../models/CustomEntity.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** Lean port of MD `hooks/api/customEntities`: read calls used by reference options. */
export const useCustomEntitiesApi = () => {
  const { tenant } = useDashboardContext()

  const getCustomEntities = useCallback(
    async (
      paginationParams: Partial<PaginationProps>
    ): Promise<{ customEntities: CustomEntity[]; totalRecords: number }> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      const { values, totalRecords } = await listCustomEntitiesCall(
        fromDataTableState(paginationParams),
        { tenant }
      )
      return {
        customEntities: values as unknown as CustomEntity[],
        totalRecords,
      }
    },
    [tenant]
  )

  /** Every custom entity, in pages of `pagination.rows` (100). */
  const getAllCustomEntities = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<CustomEntity[]> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      return fetchAll(
        listCustomEntitiesCall,
        fromDataTableState({ currentPage: 1, rows: 100, ...pagination }),
        { tenant, retries: 2 }
      ) as unknown as Promise<CustomEntity[]>
    },
    [tenant]
  )

  return { getCustomEntities, getAllCustomEntities }
}
