/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { listTaxesCall } from '@emporix/api-calls/next'
import { useTaxesApi } from './taxes'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listTaxesCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useTaxesApi()).result.current
}

describe('useTaxesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads every tax in one page of 9999, as MD did', async () => {
    vi.mocked(listTaxesCall).mockResolvedValue({
      values: [{ locationCode: 'DE' }] as never,
      totalRecords: 1,
    })

    await expect(
      renderApi('tenant-a').getAllTaxesUnpaginated()
    ).resolves.toEqual([{ locationCode: 'DE' }])
    expect(listTaxesCall).toHaveBeenCalledWith(
      { pageSize: 9999 },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant', async () => {
    await expect(renderApi('').getAllTaxesUnpaginated()).rejects.toBe(
      'No tenant provided'
    )
    expect(listTaxesCall).not.toHaveBeenCalled()
  })
})
