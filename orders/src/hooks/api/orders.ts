import { useCallback } from 'react'
import {
  createOrderTransitionCall,
  deleteOrderCall,
  fetchAll,
  generateShippingNoteCall,
  getApiClient,
  getOrderCall,
  listOrderTransitionsCall,
  listOrdersCall,
  patchOrderCall,
  updateOrderCall,
  updateOrderEntriesCall,
  type ListOrdersParams,
  type OrderEntriesUpdate,
  type OrderPatch,
  type OrderTransition,
  type OrderUpdate,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import {
  sendInvoice as sendInvoiceOperation,
  sendShippingConfirmation as sendShippingConfirmationOperation,
} from '@emporix/api-calls/platform'
import { PaginationProps, PaginatedResponse } from '../usePagination'
import { InvoiceLink, Order, OrderStatus } from '../../models/Order.model'
import { useDashboardContext } from '../../context/Dashboard.context'
import { usePermissions } from '../../context/PermissionsProvider'
import { useSites } from '../../context/SitesProvider'
import { EmployeeDomains, VendorDomains } from '../../configs/accessControls'

export interface OrderSummary {
  id: string
}

/**
 * Extra list params of the order tables: `excludeSuborders` hides the
 * suborders, every other param becomes a `key:value` clause of `q`
 * (`{ id: '(a,b)' }` → `id:(a,b)`).
 */
export type OrderListExtraParams = Record<string, string>

const noTenant = () => Promise.reject(new Error('No tenant'))

/**
 * List params as MD's order list sent them: the extra params first in `q`,
 * then the site, unquoted (`siteCode:main`), then the table filters.
 * `excludeSuborders` goes as a query param of its own.
 */
export const toOrderListParams = (
  siteCode: string | undefined,
  pagination: Partial<PaginationProps>,
  extraParams?: OrderListExtraParams
): ListOrdersParams => {
  const { excludeSuborders, ...clauses } = extraParams ?? {}
  const params = fromDataTableState(pagination)
  const q = [
    ...Object.entries(clauses).map(([key, value]) => `${key}:${value}`),
    siteCode && `siteCode:${siteCode}`,
    params.q,
  ]
    .filter(Boolean)
    .join(' ')
  return {
    ...params,
    ...(q ? { q } : {}),
    ...(excludeSuborders ? { excludeSuborders: true } : {}),
  }
}

/**
 * The orders created in the range, as MD's CSV export asked for them: a raw
 * `q`, the site unquoted after the range.
 */
export const toOrderCsvQuery = (
  siteCode: string | undefined,
  { fromDate, toDate }: { fromDate: string; toDate: string }
): string =>
  [
    `created:(>="${fromDate}" AND <="${toDate}")`,
    siteCode && `siteCode:${siteCode}`,
  ]
    .filter(Boolean)
    .join(' ')

/**
 * Reads the invoice link the order keeps in `mixins.invoice.invoiceDocument`.
 * That URL is no endpoint of a documented service, so `./next` has no call
 * for it: the API client requests it as it is, as the package root's
 * `getOrderInvoiceLink` did.
 */
export const getOrderInvoiceLink = async (
  invoiceDocument: string
): Promise<InvoiceLink> => {
  const { data } = await getApiClient().get<InvoiceLink>(invoiceDocument)
  return data
}

export const useOrdersApi = () => {
  const { tenant } = useDashboardContext()
  const { currentSite } = useSites()
  const { hasPermission } = usePermissions()
  const canViewOrders =
    hasPermission(EmployeeDomains.ORDERS_VIEWER) ||
    hasPermission(VendorDomains.VENDOR_ORDERS_VIEWER)

  /** Every order of the current site created in the range, in pages of 100. */
  const syncOrdersToCsv = useCallback(
    async (deliveryDateRange: {
      fromDate: string
      toDate: string
    }): Promise<Order[]> => {
      if (!tenant) return noTenant()
      return fetchAll(
        listOrdersCall,
        {
          pageSize: 100,
          q: toOrderCsvQuery(currentSite?.code, deliveryDateRange),
        },
        { tenant }
      ) as unknown as Promise<Order[]>
    },
    [currentSite?.code, tenant]
  )

  const fetchOrders = useCallback(
    async (
      siteCode: string | undefined,
      pagination: Partial<PaginationProps>,
      params?: OrderListExtraParams
    ): Promise<PaginatedResponse<Order>> => {
      if (!canViewOrders) {
        return Promise.reject(new Error('No permissions'))
      }
      if (!tenant) return noTenant()
      return listOrdersCall(toOrderListParams(siteCode, pagination, params), {
        tenant,
      }) as unknown as Promise<PaginatedResponse<Order>>
    },
    [tenant, canViewOrders]
  )

  /** One page of the current site's orders (MD `syncOrders`). */
  const syncOrders = useCallback(
    (pagination: Partial<PaginationProps>, params?: OrderListExtraParams) =>
      fetchOrders(currentSite?.code, pagination, params),
    [fetchOrders, currentSite?.code]
  )

  /** One page of the orders of every site (MD `syncOrdersNotSiteSpecific`). */
  const syncOrdersNotSiteSpecific = useCallback(
    (pagination: Partial<PaginationProps>, params?: OrderListExtraParams) =>
      fetchOrders(undefined, pagination, params),
    [fetchOrders]
  )

  const syncOrder = useCallback(
    (orderId: string): Promise<Order> => {
      if (!tenant) return noTenant()
      return getOrderCall(orderId, { tenant }) as unknown as Promise<Order>
    },
    [tenant]
  )

  /** Every matching order of the current site, in pages of `pagination.rows` (100). */
  const getAllOrders = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<OrderSummary[]> => {
      if (!canViewOrders) {
        return Promise.reject(new Error('No permissions'))
      }
      if (!tenant) return noTenant()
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

  /** The statuses the order can move to. */
  const getStatusChanges = useCallback(
    (orderId: string): Promise<OrderTransition[]> => {
      if (!tenant) return noTenant()
      return listOrderTransitionsCall(orderId, { tenant })
    },
    [tenant]
  )

  const changeOrderStatus = useCallback(
    (orderId: string, newStatus: OrderStatus): Promise<void> => {
      if (!tenant) return noTenant()
      return createOrderTransitionCall(
        orderId,
        { status: newStatus as OrderTransition['status'] },
        { tenant }
      )
    },
    [tenant]
  )

  /**
   * Sends the entries and returns the order the API recalculated with them,
   * without saving it (no `store`); the order is saved with `putOrder`.
   */
  const addEntries = useCallback(
    (orderId: string, entries: OrderEntriesUpdate): Promise<Order> => {
      if (!tenant) return noTenant()
      return updateOrderEntriesCall(orderId, entries, undefined, {
        tenant,
      }) as unknown as Promise<Order>
    },
    [tenant]
  )

  // The order-v2 models of ./next are narrower than the order the remote
  // shows, so the payloads are cast at this boundary only.
  const putOrder = useCallback(
    (order: Order): Promise<void> => {
      if (!tenant) return noTenant()
      return updateOrderCall(
        order.id,
        order as unknown as OrderUpdate,
        undefined,
        {
          tenant,
        }
      )
    },
    [tenant]
  )

  const patchOrder = useCallback(
    (orderId: string, order: Partial<Order>): Promise<void> => {
      if (!tenant) return noTenant()
      return patchOrderCall(
        orderId,
        order as unknown as OrderPatch,
        undefined,
        {
          tenant,
        }
      )
    },
    [tenant]
  )

  const deleteOrder = useCallback(
    (orderId: string): Promise<void> => {
      if (!tenant) return noTenant()
      return deleteOrderCall(orderId, { tenant })
    },
    [tenant]
  )

  /** The delivery note of the order, as a PDF. */
  const orderDeliveryNote = useCallback(
    (order: Pick<Order, 'id'>): Promise<Blob> => {
      if (!tenant) return noTenant()
      return generateShippingNoteCall(order.id, { tenant })
    },
    [tenant]
  )

  /**
   * Emails the shipping confirmation of the saved order and raises its
   * extended status to 70 when it is lower.
   */
  const sendShippingConfirmation = useCallback(
    (order: Pick<Order, 'id'>): Promise<void> => {
      if (!tenant) return noTenant()
      return sendShippingConfirmationOperation(order.id, { tenant })
    },
    [tenant]
  )

  /**
   * Generates the invoice of the saved order when it has none, emails it and
   * raises the order's extended status to 80 when it is lower.
   */
  const sendInvoice = useCallback(
    (order: Pick<Order, 'id'>): Promise<void> => {
      if (!tenant) return noTenant()
      return sendInvoiceOperation(order.id, { tenant })
    },
    [tenant]
  )

  return {
    addEntries,
    changeOrderStatus,
    deleteOrder,
    getAllOrders,
    getOrderInvoiceLink,
    getStatusChanges,
    orderDeliveryNote,
    patchOrder,
    putOrder,
    sendInvoice,
    sendShippingConfirmation,
    syncOrder,
    syncOrders,
    syncOrdersNotSiteSpecific,
    syncOrdersToCsv,
  }
}
