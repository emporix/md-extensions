import { useCallback } from 'react'
import {
  createReturnCall,
  deleteReturnCall,
  getReturnCall,
  listReturnsCall,
  patchReturnCall,
  updateReturnCall,
  type ReturnCreate,
  type ReturnPatchOperation,
  type ReturnUpdate,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import {
  ReturnDetails,
  ReturnForm,
  ReturnUpdateRequest,
} from '../../models/Returns.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/**
 * Returns calls bound to the host tenant, with the requests the old calls
 * sent. The calls encode the return id in the path.
 */
export const useReturnsApi = () => {
  const { tenant } = useDashboardContext()

  const deleteReturns = useCallback(
    (ids: string[]) => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      return Promise.all(ids.map((id) => deleteReturnCall(id, { tenant })))
    },
    [tenant]
  )

  /** One page of returns, with the table filters in `q` as before. */
  const getReturns = useCallback(
    (pagination: Partial<PaginationProps>) => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      return listReturnsCall(fromDataTableState(pagination), { tenant })
    },
    [tenant]
  )

  /** Resolves to the new return's `{ id }`. */
  const createReturn = useCallback(
    (form: ReturnForm) => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      return createReturnCall(form as unknown as ReturnCreate, { tenant })
    },
    [tenant]
  )

  const getReturnsDetails = useCallback(
    (returnId: string) => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      return getReturnCall(returnId, {
        tenant,
      }) as unknown as Promise<ReturnDetails>
    },
    [tenant]
  )

  /** PUTs the return as given, its id included, as before. */
  const updateReturn = useCallback(
    (returnDetails: ReturnDetails) => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      return updateReturnCall(
        returnDetails.id,
        returnDetails as unknown as ReturnUpdate,
        { tenant }
      )
    },
    [tenant]
  )

  /** PATCHes the operations; a single operation goes as a list of one. */
  const patchReturn = useCallback(
    (id: string, operations: ReturnUpdateRequest[] | ReturnUpdateRequest) => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      const list = Array.isArray(operations) ? operations : [operations]
      return patchReturnCall(id, list as unknown as ReturnPatchOperation[], {
        tenant,
      })
    },
    [tenant]
  )

  return {
    getReturns,
    deleteReturns,
    getReturnsDetails,
    updateReturn,
    patchReturn,
    createReturn,
  }
}
