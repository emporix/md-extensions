import { useCallback } from 'react'
import {
  createInvoiceJobCall,
  type InvoiceJobCreatedResponse,
} from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'

export const useInvoiceApi = () => {
  const { tenant } = useDashboardContext()

  /** Starts a manual invoice job for the order. */
  const sendInvoiceJob = useCallback(
    async (orderId: string): Promise<InvoiceJobCreatedResponse> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return createInvoiceJobCall(
        { jobType: 'MANUAL', orderIds: [orderId] },
        { tenant }
      )
    },
    [tenant]
  )

  return { sendInvoiceJob }
}
