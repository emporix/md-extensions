import { useCallback } from 'react'
import {
  fetchAll,
  getCustomInstanceCall,
  listCustomInstancesCall,
  type ListCustomInstancesParams,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { CustomInstance } from '../../models/CustomInstance.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** Lean port of MD `hooks/api/customInstances`: read calls used by mixin references. */
export const useCustomInstancesApi = () => {
  const { tenant } = useDashboardContext()

  const getCustomInstances = useCallback(
    async (
      type: string,
      paginationParams: Partial<PaginationProps>
    ): Promise<{ customInstances: CustomInstance[]; totalRecords: number }> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      if (!type) {
        return Promise.reject('No type provided')
      }
      const { values, totalRecords } = await listCustomInstancesCall(
        type,
        fromDataTableState(paginationParams),
        { tenant }
      )
      return {
        customInstances: values as unknown as CustomInstance[],
        totalRecords,
      }
    },
    [tenant]
  )

  const getCustomInstanceById = useCallback(
    (type: string, id: string): Promise<CustomInstance> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      if (!type) {
        return Promise.reject('No type provided')
      }
      if (!id) {
        return Promise.reject('No id provided')
      }
      return getCustomInstanceCall(type, id, undefined, {
        tenant,
      }) as unknown as Promise<CustomInstance>
    },
    [tenant]
  )

  /** Every matching instance of `type`, in pages of `pagination.rows` (100). */
  const getAllCustomInstances = useCallback(
    async (
      type: string,
      pagination?: Partial<PaginationProps>
    ): Promise<CustomInstance[]> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      if (!type) {
        return Promise.reject('No type provided')
      }
      return fetchAll(
        (params: ListCustomInstancesParams, options) =>
          listCustomInstancesCall(type, params, options),
        fromDataTableState({ currentPage: 1, rows: 100, ...pagination }),
        { tenant, retries: 2 }
      ) as unknown as Promise<CustomInstance[]>
    },
    [tenant]
  )

  return { getCustomInstances, getAllCustomInstances, getCustomInstanceById }
}
