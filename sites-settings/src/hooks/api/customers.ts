import { useCallback } from 'react'
import {
  buildQ,
  fetchAll,
  getCustomerCall,
  listCustomersCall,
  type ListCustomersParams,
  type QueryFilter,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { Customer, CustomerBusinessModel } from '../../models/Customer.model'
import { usePermissions } from '../../context/PermissionsProvider'
import { useDashboardContext } from '../../context/Dashboard.context'
import { EmployeeDomains } from '../../configs/accessControls'

const CUSTOMERS_ONLY = 'type:("CUSTOMER" OR missing)'

const hasValue = (value: unknown) =>
  value !== null &&
  value !== undefined &&
  (Array.isArray(value)
    ? value.some((entry) => entry !== null && entry !== undefined && `${entry}`)
    : `${value}`.length > 0)

/**
 * List params as MD's customer list sent them: every table filter as a
 * substring match on its value (an id list joined by commas, as one value),
 * then the customer type, and the mixins expanded.
 */
export const toCustomerListParams = (
  pagination: Partial<PaginationProps>,
  businessModel?: CustomerBusinessModel
): ListCustomersParams => {
  const { pageNumber, pageSize, sort } = fromDataTableState(pagination)
  const filters: QueryFilter[] = Object.entries(
    pagination.filters ?? {}
  ).flatMap(([field, entry]) => {
    const value = (entry as { value?: unknown } | undefined)?.value
    return hasValue(value)
      ? [{ field, op: 'contains' as const, value: String(value) }]
      : []
  })
  const q =
    [buildQ(filters), CUSTOMERS_ONLY].filter(Boolean).join(' ') +
    (businessModel ? `; businessModel:${businessModel}` : '')
  return {
    pageNumber,
    pageSize,
    ...(sort ? { sort } : {}),
    q,
    expand: 'mixin:*',
  }
}

/** Lean port of MD `hooks/api/customers`: only the calls the mixins reference selector uses. */
export const useCustomerApi = () => {
  const { tenant } = useDashboardContext()
  const { hasPermission } = usePermissions()
  const canViewCustomers = hasPermission(EmployeeDomains.CUSTOMERS_VIEWER)

  const syncCustomers = useCallback(
    (
      paginationParams: Partial<PaginationProps>,
      businessModel?: CustomerBusinessModel
    ) => {
      if (!canViewCustomers) {
        return Promise.reject('no permissions')
      }
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return listCustomersCall(
        toCustomerListParams(paginationParams, businessModel),
        { tenant }
      ) as unknown as Promise<{ values: Customer[]; totalRecords: number }>
    },
    [tenant, canViewCustomers]
  )

  /** The customer with its addresses and mixins. */
  const syncCustomer = useCallback(
    (customerId: string): Promise<Customer> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return getCustomerCall(
        customerId,
        { expand: 'addresses,mixin:*' },
        { tenant }
      ) as unknown as Promise<Customer>
    },
    [tenant]
  )

  /** Every matching customer, in pages of `pagination.rows` (100). */
  const getAllCustomers = useCallback(
    async (pagination?: Partial<PaginationProps>): Promise<Customer[]> => {
      if (!canViewCustomers) {
        return Promise.reject('no permissions')
      }
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return fetchAll(
        listCustomersCall,
        toCustomerListParams({ currentPage: 1, rows: 100, ...pagination }),
        { tenant, retries: 2 }
      ) as unknown as Promise<Customer[]>
    },
    [tenant, canViewCustomers]
  )

  return { syncCustomers, syncCustomer, getAllCustomers }
}
