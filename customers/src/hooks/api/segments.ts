import { useCallback } from 'react'
import {
  fetchAll,
  getSegmentCall,
  listSegmentsCall,
  type ListSegmentsParams,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { Segment } from '../../models/Segment.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** Lean port of MD `hooks/api/segments`: the calls the mixins reference selector and the customer page use. */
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

  /**
   * Every matching segment, in pages of `pagination.rows` (100). As before,
   * `siteCode` adds a `siteCode:` clause to the query, and `params` go along
   * as query params (the customer page asks for one customer's segments).
   */
  const getAllSegments = useCallback(
    async (
      pagination?: Partial<PaginationProps>,
      siteCode?: string,
      params?: Pick<ListSegmentsParams, 'customerId'>
    ): Promise<Segment[]> => {
      if (!tenant) {
        return Promise.reject('no config')
      }
      const listParams = fromDataTableState({
        currentPage: 1,
        rows: 100,
        ...pagination,
      })
      const q = siteCode
        ? [listParams.q, `siteCode:${siteCode}`].filter(Boolean).join(' ')
        : listParams.q
      return fetchAll(
        listSegmentsCall,
        { ...listParams, ...(q ? { q } : {}), ...params },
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
