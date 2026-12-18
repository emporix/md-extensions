/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createCouponCall,
  deleteCouponCall,
  getCouponCall,
  listCouponsCall,
  patchCouponCall,
  updateCouponCall,
} from '@emporix/api-calls/next'
import { toCouponListParams, useCouponsApi } from './coupons'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createCouponCall: vi.fn(),
  deleteCouponCall: vi.fn(),
  getCouponCall: vi.fn(),
  listCouponsCall: vi.fn(),
  patchCouponCall: vi.fn(),
  updateCouponCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCouponsApi()).result.current
}

const coupon = { code: 'SALE#1', name: 'Spring sale', discountType: 'PERCENT' }

describe('toCouponListParams', () => {
  it('puts the extra q before the table filters', () => {
    expect(
      toCouponListParams(
        {
          currentPage: 2,
          rows: 10,
          sortField: 'code',
          sortOrder: 1,
          filters: { name: { value: 'sale', matchMode: 'contains' } },
        },
        'issuedTo:C1'
      )
    ).toEqual({
      pageNumber: 2,
      pageSize: 10,
      sort: 'code:ASC',
      filters: [{ field: 'name', op: 'contains', value: 'sale' }],
      q: 'issuedTo:C1',
    })
  })

  it('sends no q without an extra one', () => {
    expect(toCouponListParams({ currentPage: 1, rows: 10 })).toEqual({
      pageNumber: 1,
      pageSize: 10,
    })
  })
})

describe('useCouponsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lists a page of the coupons of the tenant', async () => {
    vi.mocked(listCouponsCall).mockResolvedValue({
      values: [coupon] as never,
      totalRecords: 23,
    })

    await expect(
      renderApi('tnt').syncCoupons({ currentPage: 1, rows: 10 })
    ).resolves.toEqual({ values: [coupon], totalRecords: 23 })
    expect(listCouponsCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 10 },
      { tenant: 'tnt' }
    )
  })

  it('reads one coupon by its code', async () => {
    vi.mocked(getCouponCall).mockResolvedValue(coupon as never)

    await expect(renderApi('tnt').getCoupon('SALE#1')).resolves.toBe(coupon)
    expect(getCouponCall).toHaveBeenCalledWith('SALE#1', undefined, {
      tenant: 'tnt',
    })
  })

  it('creates a coupon and resolves to its code', async () => {
    vi.mocked(createCouponCall).mockResolvedValue({ id: 'NEW10' })

    await expect(
      renderApi('tnt').createCoupon({ name: 'New ten', code: 'NEW10' })
    ).resolves.toBe('NEW10')
    expect(createCouponCall).toHaveBeenCalledWith(
      { name: 'New ten', code: 'NEW10' },
      { tenant: 'tnt' }
    )
  })

  it('replaces, patches and deletes a coupon by its code', async () => {
    const api = renderApi('tnt')

    await api.updateCoupon(coupon as never, 'SALE#1')
    await api.patchCoupon({ mixins: { a: { b: 1 } } }, 'SALE#1')
    await api.deleteCoupon('SALE#1')

    expect(updateCouponCall).toHaveBeenCalledWith('SALE#1', coupon, {
      tenant: 'tnt',
    })
    expect(patchCouponCall).toHaveBeenCalledWith(
      'SALE#1',
      { mixins: { a: { b: 1 } } },
      { tenant: 'tnt' }
    )
    expect(deleteCouponCall).toHaveBeenCalledWith('SALE#1', { tenant: 'tnt' })
  })

  it('rejects without a tenant and sends nothing', async () => {
    const api = renderApi('')

    await expect(api.syncCoupons({ currentPage: 1, rows: 10 })).rejects.toThrow(
      'No tenant'
    )
    await expect(api.createCoupon({ name: 'x' })).rejects.toThrow('No tenant')
    await expect(api.deleteCoupon('SALE#1')).rejects.toThrow('No tenant')
    expect(listCouponsCall).not.toHaveBeenCalled()
    expect(createCouponCall).not.toHaveBeenCalled()
    expect(deleteCouponCall).not.toHaveBeenCalled()
  })
})
