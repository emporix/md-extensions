/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { createInvoiceJobCall } from '@emporix/api-calls/next'
import { useInvoiceApi } from './invoice'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createInvoiceJobCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useInvoiceApi()).result.current
}

describe('useInvoiceApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('starts a manual invoice job for the order', async () => {
    vi.mocked(createInvoiceJobCall).mockResolvedValue({ jobId: 'job-1' })

    await expect(renderApi('tenant-a').sendInvoiceJob('o1')).resolves.toEqual({
      jobId: 'job-1',
    })
    expect(createInvoiceJobCall).toHaveBeenCalledWith(
      { jobType: 'MANUAL', orderIds: ['o1'] },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant and sends nothing', async () => {
    await expect(renderApi('').sendInvoiceJob('o1')).rejects.toThrow(
      'No tenant'
    )
    expect(createInvoiceJobCall).not.toHaveBeenCalled()
  })
})
