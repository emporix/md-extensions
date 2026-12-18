import { useCallback } from 'react'
import {
  capturePaymentCall,
  getPaymentTransactionCall,
  listPaymentModesCall,
  refundPaymentCall,
  type PaymentCaptureResult,
  type PaymentOperationResult,
} from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'
import type {
  PaymentMethod,
  PaymentTransaction,
} from '../../models/PaymentGateway.model'

export const usePaymentGatewayApi = () => {
  const { tenant } = useDashboardContext()

  /** The payment modes the tenant configured. */
  const getPaymentMethods = useCallback(async (): Promise<PaymentMethod[]> => {
    if (!tenant) return Promise.reject(new Error('No tenant'))
    return listPaymentModesCall({ tenant }) as unknown as Promise<
      PaymentMethod[]
    >
  }, [tenant])

  const fetchTransaction = useCallback(
    async (transactionId: string): Promise<PaymentTransaction> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return getPaymentTransactionCall(transactionId, {
        tenant,
      }) as unknown as Promise<PaymentTransaction>
    },
    [tenant]
  )

  const refundTransaction = useCallback(
    async (
      transactionId: string,
      amount: number,
      currency: string
    ): Promise<PaymentOperationResult> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return refundPaymentCall(transactionId, { amount, currency }, { tenant })
    },
    [tenant]
  )

  const captureTransaction = useCallback(
    async (
      transactionId: string,
      amount: number,
      currency: string
    ): Promise<PaymentCaptureResult> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return capturePaymentCall(transactionId, { amount, currency }, { tenant })
    },
    [tenant]
  )

  return {
    getPaymentMethods,
    fetchTransaction,
    refundTransaction,
    captureTransaction,
  }
}
