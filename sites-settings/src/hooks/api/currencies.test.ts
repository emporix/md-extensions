/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { listCurrenciesCall } from '@emporix/api-calls/next'
import { useCurrenciesApi } from './currencies'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listCurrenciesCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCurrenciesApi()).result.current
}

describe('useCurrenciesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads up to 1000 currencies sorted as MD sorted them', async () => {
    vi.mocked(listCurrenciesCall).mockResolvedValue({
      values: [{ code: 'EUR' }] as never,
      totalRecords: 1,
    })

    await expect(renderApi('tenant-a').syncCurrencies()).resolves.toEqual([
      { code: 'EUR' },
    ])
    expect(listCurrenciesCall).toHaveBeenCalledWith(
      { pageSize: 1000, sort: 'name,code:desc' },
      { tenant: 'tenant-a' }
    )
  })
})
