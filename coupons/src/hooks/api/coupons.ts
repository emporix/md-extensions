import { useCallback } from 'react'
import {
  createCouponCall,
  deleteCouponCall,
  getCouponCall,
  listCouponsCall,
  patchCouponCall,
  updateCouponCall,
  type Coupon,
  type CouponCreate,
  type CouponPatch,
  type CouponUpdate,
  type ListCouponsParams,
  type PaginatedResponse,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { useDashboardContext } from '../../context/Dashboard.context'

/**
 * List params of the coupon table: the extra `q` first, then the table
 * filters, as the package root's `fetchCoupons` joined them.
 */
export const toCouponListParams = (
  pagination: Partial<PaginationProps>,
  q?: string
): ListCouponsParams => {
  const params = fromDataTableState(pagination)
  const query = [q, params.q].filter(Boolean).join(' ')
  return { ...params, ...(query ? { q: query } : {}) }
}

/** Port of MD `hooks/api/coupons` — the calls the coupons screens use. */
export const useCouponsApi = () => {
  const { tenant } = useDashboardContext()

  const getCoupon = useCallback(
    (couponCode: string): Promise<Coupon> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return getCouponCall(couponCode, undefined, { tenant })
    },
    [tenant]
  )

  const syncCoupons = useCallback(
    (
      pagination: Partial<PaginationProps>,
      q?: string
    ): Promise<PaginatedResponse<Coupon>> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return listCouponsCall(toCouponListParams(pagination, q), { tenant })
    },
    [tenant]
  )

  /** Creates the coupon and resolves to its code. */
  const createCoupon = useCallback(
    async (coupon: Partial<Coupon>): Promise<string> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      const { id } = await createCouponCall(coupon as CouponCreate, { tenant })
      return id
    },
    [tenant]
  )

  /** Replaces the coupon stored under `code` (PUT with `partial=false`). */
  const updateCoupon = useCallback(
    (coupon: Partial<Coupon>, code: string): Promise<void> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return updateCouponCall(code, coupon as CouponUpdate, { tenant })
    },
    [tenant]
  )

  const patchCoupon = useCallback(
    (coupon: Partial<Coupon>, oldCode: string): Promise<void> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return patchCouponCall(oldCode, coupon as CouponPatch, { tenant })
    },
    [tenant]
  )

  const deleteCoupon = useCallback(
    (code: string): Promise<void> => {
      if (!tenant) return Promise.reject(new Error('No tenant'))
      return deleteCouponCall(code, { tenant })
    },
    [tenant]
  )

  return {
    getCoupon,
    syncCoupons,
    createCoupon,
    updateCoupon,
    patchCoupon,
    deleteCoupon,
  }
}
