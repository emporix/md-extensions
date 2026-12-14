import { useMemo } from 'react'
import {
  createQuoteReasonCall,
  deleteQuoteReasonCall,
  fetchAll,
  getQuoteReasonCall,
  listQuoteReasonsCall,
  updateQuoteReasonCall,
  type QuoteReasonUpdate,
} from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'
import type {
  QuoteReason,
  QuoteReasonPayload,
} from '../../models/QuoteReason.model'

/** Quote-reason calls bound to the host tenant. */
export const useQuoteReasonsApi = () => {
  const { tenant } = useDashboardContext()

  return useMemo(() => {
    const options = { tenant }
    return {
      /** Every quote reason, in pages of 1000. */
      getQuoteReasons: (): Promise<QuoteReason[]> =>
        fetchAll(listQuoteReasonsCall, { pageSize: 1000 }, options),
      getQuoteReason: (id: string) => getQuoteReasonCall(id, options),
      /** Resolves to the id of the new quote reason. */
      createQuoteReason: async (
        payload: QuoteReasonPayload
      ): Promise<string> => {
        const { id } = await createQuoteReasonCall(payload, options)
        return id
      },
      /** `payload` carries the loaded `metadata.version`. */
      editQuoteReason: (id: string, payload: QuoteReasonPayload) =>
        updateQuoteReasonCall(id, payload as QuoteReasonUpdate, options),
      deleteQuoteReason: (id: string) => deleteQuoteReasonCall(id, options),
    }
  }, [tenant])
}
