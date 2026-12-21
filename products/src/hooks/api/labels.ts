import { useCallback } from 'react'
import { listLabelsCall, type PaginatedResponse } from '@emporix/api-calls/next'
import { Label } from '../../models/Labels.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** The label read of the product form. */
export const useLabelsApi = () => {
  const { tenant } = useDashboardContext()

  /** One page of labels, as MD's call read it. */
  const getLabels = useCallback((): Promise<PaginatedResponse<Label>> => {
    if (!tenant) {
      return Promise.reject('No tenant provided')
    }
    return listLabelsCall(undefined, { tenant }) as unknown as Promise<
      PaginatedResponse<Label>
    >
  }, [tenant])

  return { getLabels }
}
