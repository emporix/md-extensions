import { useCallback } from 'react'
import {
  fetchAll,
  getOrderCall,
  listOrdersCall,
  type ListOrdersParams,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps, PaginatedResponse } from '../usePagination'
import { Order } from '../../models/Order.model'
import { useDashboardContext } from '../../context/Dashboard.context'
import { usePermissions } from '../../context/PermissionsProvider'
import { useSites } from '../../context/SitesProvider'
import { EmployeeDomains, VendorDomains } from '../../configs/accessControls'

export interface OrderSummary {
  id: string
}

const noTenant = () => Promise.reject(new Error('No tenant'))

/**
 * List params as MD's order list sent them: the site first in `q`, unquoted
 * (`siteCode:main`), then the table filters.
 */
export const toOrderListParams = (
  siteCode: string | undefined,
  pagination: Partial<PaginationProps>
): ListOrdersParams => {
  const params = fromDataTableState(pagination)
  const q = [siteCode && `siteCode:${siteCode}`, params.q]
    .filter(Boolean)
    .join(' ')
  return { ...params, ...(q ? { q } : {}) }
}

/** Lean port of MD `hooks/api/orders`: the calls the return wizard and the mixins reference selector use. */
export const useOrdersApi = () => {
  const { tenant } = useDashboardContext()
  const { currentSite } = useSites()
  const { hasPermission } = usePermissions()
  const canViewOrders =
    hasPermission(EmployeeDomains.ORDERS_VIEWER) ||
    hasPermission(VendorDomains.VENDOR_ORDERS_VIEWER)

  /** One page of the current site's orders. */
  const syncOrders = useCallback(
    (
      pagination: Partial<PaginationProps>
    ): Promise<PaginatedResponse<Order>> => {
      if (!canViewOrders) {
        return Promise.reject('No permissions')
      }
      if (!tenant) return Promise.reject('No tenant')
      return listOrdersCall(toOrderListParams(currentSite?.code, pagination), {
        tenant,
      }) as unknown as Promise<PaginatedResponse<Order>>
    },
    [tenant, canViewOrders, currentSite?.code]
  )

  /** One page of the orders of every site (the return wizard's order picker). */
  const syncOrdersNotSiteSpecific = useCallback(
    (
      pagination: Partial<PaginationProps>
    ): Promise<PaginatedResponse<Order>> => {
      if (!canViewOrders) {
        return Promise.reject(new Error('No permissions'))
      }
      if (!tenant) return noTenant()
      return listOrdersCall(toOrderListParams(undefined, pagination), {
        tenant,
      }) as unknown as Promise<PaginatedResponse<Order>>
    },
    [tenant, canViewOrders]
  )

  const syncOrder = useCallback(
    (orderId: string): Promise<Order> => {
      if (!tenant) return Promise.reject('No tenant')
      return getOrderCall(orderId, { tenant }) as unknown as Promise<Order>
    },
    [tenant]
  )

  /** Every matching order of the current site, in pages of `pagination.rows` (100). */
  const getAllOrders = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<OrderSummary[]> => {
      if (!canViewOrders) {
        return Promise.reject('No permissions')
      }
      if (!tenant) return Promise.reject('No tenant')
      return fetchAll(
        listOrdersCall,
        toOrderListParams(currentSite?.code, {
          currentPage: 1,
          rows: 100,
          ...pagination,
        }),
        { tenant, retries: 2 }
      ) as unknown as Promise<OrderSummary[]>
    },
    [tenant, canViewOrders, currentSite?.code]
  )

  return { syncOrders, syncOrdersNotSiteSpecific, syncOrder, getAllOrders }
}
