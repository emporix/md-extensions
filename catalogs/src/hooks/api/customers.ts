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

const isBlank = (value: unknown) =>
  value === null || value === undefined || `${value}` === ''

/**
 * A list of values (the reference selector's id batch) is an in-list; any
 * other value a substring match, as MD's customer list searched. MD sent the
 * id batch as one substring of the joined ids, `id:~(a,b)`, which matches no
 * customer.
 */
const toFilter = (field: string, value: unknown): QueryFilter[] => {
  if (Array.isArray(value)) {
    const values = value.filter((entry) => !isBlank(entry)).map(String)
    return values.length > 0 ? [{ field, op: 'in', value: values }] : []
  }
  return isBlank(value) ? [] : [{ field, op: 'contains', value: String(value) }]
}

/**
 * List params as MD's customer list sent them: the table filters, then the
 * customer type, and the mixins expanded.
 */
export const toCustomerListParams = (
  pagination: Partial<PaginationProps>,
  businessModel?: CustomerBusinessModel
): ListCustomersParams => {
  const { pageNumber, pageSize, sort } = fromDataTableState(pagination)
  const filters = Object.entries(pagination.filters ?? {}).flatMap(
    ([field, entry]) =>
      toFilter(field, (entry as { value?: unknown } | undefined)?.value)
  )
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
