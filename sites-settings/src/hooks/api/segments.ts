import { useCallback } from 'react'
import {
  fetchAll,
  getSegmentCall,
  listSegmentsCall,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { Segment } from '../../models/Segment.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** Lean port of MD `hooks/api/segments`: only the calls the mixins reference selector uses. */
export const useSegmentsApi = () => {
  const { tenant } = useDashboardContext()

  const getSegments = useCallback(
    async (
      paginationParams: Partial<PaginationProps>
    ): Promise<{ segments: Segment[]; totalRecords: number }> => {
      if (!tenant) {
        return Promise.reject('no config')
      }
      const { values, totalRecords } = await listSegmentsCall(
        fromDataTableState(paginationParams),
        { tenant }
      )
      return { segments: values as unknown as Segment[], totalRecords }
    },
    [tenant]
  )

  /** Every matching segment, in pages of `pagination.rows` (100). */
  const getAllSegments = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<Segment[]> => {
      if (!tenant) {
        return Promise.reject('no config')
      }
      return fetchAll(
        listSegmentsCall,
        fromDataTableState({ currentPage: 1, rows: 100, ...pagination }),
        { tenant, retries: 2 }
      ) as unknown as Promise<Segment[]>
    },
    [tenant]
  )

  const getSegmentById = useCallback(
    (id: string): Promise<Segment> => {
      if (!tenant) {
        return Promise.reject('no config')
      }
      return getSegmentCall(id, undefined, {
        tenant,
      }) as unknown as Promise<Segment>
    },
    [tenant]
  )

  return { getSegments, getAllSegments, getSegmentById }
}
