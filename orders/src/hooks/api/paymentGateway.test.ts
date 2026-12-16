/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  capturePaymentCall,
  getPaymentTransactionCall,
  listPaymentModesCall,
  refundPaymentCall,
} from '@emporix/api-calls/next'
import { usePaymentGatewayApi } from './paymentGateway'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  capturePaymentCall: vi.fn(),
  getPaymentTransactionCall: vi.fn(),
  listPaymentModesCall: vi.fn(),
  refundPaymentCall: vi.fn(),
}))

const captureCall = vi.mocked(capturePaymentCall)

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => usePaymentGatewayApi()).result.current
}

describe('usePaymentGatewayApi.captureTransaction', () => {
  beforeEach(() => {
    captureCall.mockReset()
  })

  it('captures the amount for the dashboard tenant', async () => {
    captureCall.mockResolvedValue({ successful: true, captureId: 'cpt_1' })

    await expect(
      renderApi('mrworkerdev').captureTransaction('tx-1', 100, 'EUR')
    ).resolves.toEqual({ successful: true, captureId: 'cpt_1' })

    expect(captureCall).toHaveBeenCalledWith(
      'tx-1',
      { amount: 100, currency: 'EUR' },
      { tenant: 'mrworkerdev' }
    )
  })

  it('rejects without a tenant and sends nothing', async () => {
    await expect(
      renderApi('').captureTransaction('tx-1', 100, 'EUR')
    ).rejects.toThrow('No tenant')
    expect(captureCall).not.toHaveBeenCalled()
  })
})

describe('usePaymentGatewayApi reads and refunds', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lists the payment modes of the tenant', async () => {
    const modes = [
      { id: 'm1', code: 'card', active: true, provider: 'SPREEDLY' },
    ]
    vi.mocked(listPaymentModesCall).mockResolvedValue(modes as never)

    await expect(renderApi('mrworkerdev').getPaymentMethods()).resolves.toBe(
      modes
    )
    expect(listPaymentModesCall).toHaveBeenCalledWith({ tenant: 'mrworkerdev' })
  })

  it('reads a transaction', async () => {
    vi.mocked(getPaymentTransactionCall).mockResolvedValue({
      id: 'tx-1',
    } as never)

    await expect(
      renderApi('mrworkerdev').fetchTransaction('tx-1')
    ).resolves.toEqual({ id: 'tx-1' })
    expect(getPaymentTransactionCall).toHaveBeenCalledWith('tx-1', {
      tenant: 'mrworkerdev',
    })
  })

  it('refunds the amount in the order currency', async () => {
    vi.mocked(refundPaymentCall).mockResolvedValue({ successful: true })

    await expect(
      renderApi('mrworkerdev').refundTransaction('tx-1', 25, 'EUR')
    ).resolves.toEqual({ successful: true })
    expect(refundPaymentCall).toHaveBeenCalledWith(
      'tx-1',
      { amount: 25, currency: 'EUR' },
      { tenant: 'mrworkerdev' }
    )
  })

  it('reads and refunds nothing without a tenant', async () => {
    const api = renderApi('')

    await expect(api.getPaymentMethods()).rejects.toThrow('No tenant')
    await expect(api.fetchTransaction('tx-1')).rejects.toThrow('No tenant')
    await expect(api.refundTransaction('tx-1', 25, 'EUR')).rejects.toThrow(
      'No tenant'
    )
    expect(listPaymentModesCall).not.toHaveBeenCalled()
    expect(getPaymentTransactionCall).not.toHaveBeenCalled()
    expect(refundPaymentCall).not.toHaveBeenCalled()
  })
})
