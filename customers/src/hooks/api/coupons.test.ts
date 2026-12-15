/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { listCouponsCall, type Coupon } from '@emporix/api-calls/next'
import { useCouponsApi } from './coupons'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listCouponsCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCouponsApi()).result.current
}

describe('useCouponsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("queries the customer's referral coupon and resolves to the first one", async () => {
    const coupon = { code: 'REF-1' } as Coupon
    vi.mocked(listCouponsCall).mockResolvedValue({
      values: [coupon, { code: 'REF-2' } as Coupon],
      totalRecords: 2,
    })

    await expect(renderApi('tenant-a').getReferralCoupon('c1')).resolves.toBe(
      coupon
    )
    expect(listCouponsCall).toHaveBeenCalledWith(
      { q: 'issuedTo:c1 referralCoupon:true' },
      { tenant: 'tenant-a' }
    )
  })

  it('resolves to null when the customer has no referral coupon', async () => {
    vi.mocked(listCouponsCall).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })

    await expect(renderApi('tenant-a').getReferralCoupon('c1')).resolves.toBe(
      null
    )
  })

  it('rejects without a tenant and sends no request', async () => {
    await expect(renderApi('').getReferralCoupon('c1')).rejects.toThrow(
      'No tenant'
    )
    expect(listCouponsCall).not.toHaveBeenCalled()
  })
})
