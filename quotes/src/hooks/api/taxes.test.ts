/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { calculateTaxCall, getTaxCall } from '@emporix/api-calls/next'
import { useTaxesApi } from './taxes'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  calculateTaxCall: vi.fn(),
  getTaxCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useTaxesApi()).result.current
}

describe('useTaxesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads the tax of a country', async () => {
    const tax = { location: { countryCode: 'DE' }, taxClasses: [] }
    vi.mocked(getTaxCall).mockResolvedValue(tax as never)

    await expect(renderApi('tenant-a').getTax('DE')).resolves.toBe(tax)
    expect(getTaxCall).toHaveBeenCalledWith('DE', { tenant: 'tenant-a' })
  })

  it('calculates the gross price of a net price', async () => {
    vi.mocked(calculateTaxCall).mockResolvedValue({
      output: { grossPrice: 11.9 },
    } as never)

    await expect(
      renderApi('tenant-a').calculateTax(10, 'DE', 'STANDARD')
    ).resolves.toBe(11.9)
    expect(calculateTaxCall).toHaveBeenCalledWith(
      {
        input: {
          targetLocation: { countryCode: 'DE' },
          targetTaxClass: 'STANDARD',
          includesTax: false,
          price: 10,
        },
      },
      { tenant: 'tenant-a' }
    )
  })

  it('keeps the price when the service returns no gross price', async () => {
    vi.mocked(calculateTaxCall).mockResolvedValue({} as never)

    await expect(
      renderApi('tenant-a').calculateTax(10, 'DE', 'STANDARD')
    ).resolves.toBe(10)
  })

  it('keeps the price without a country or a tax class, and sends nothing', async () => {
    const api = renderApi('tenant-a')

    await expect(api.calculateTax(10, undefined, 'STANDARD')).resolves.toBe(10)
    await expect(api.calculateTax(10, 'DE')).resolves.toBe(10)
    expect(calculateTaxCall).not.toHaveBeenCalled()
  })

  it('rejects a read without a tenant and sends nothing', async () => {
    await expect(renderApi('').getTax('DE')).rejects.toBe('No tenant provided')
    expect(getTaxCall).not.toHaveBeenCalled()
  })
})
