import type {
  DataTableFilterMeta,
  DataTableFilterMetaData,
} from '@emporix/component-library'

import type { Customer } from '../models/Customer.model'
import type { Order } from '../models/Order.model'
import type {
  ReturnEntry,
  ReturnForm,
  ReturnOrder,
  ReturnOrderItem,
} from '../models/Returns.model'

/** Customer id the order service gives orders placed without an account. */
export const ANONYMOUS_CUSTOMER_ID = 'ANONYMOUS'

export const isAnonymousOrder = (order: Order): boolean =>
  order.customer?.id === ANONYMOUS_CUSTOMER_ID

export type ReturnRequestor =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'customer'
      readonly customerId: string
      readonly firstName?: string
      readonly lastName?: string
      readonly email?: string
    }
  | { readonly kind: 'anonymous'; readonly email: string }

/**
 * Who the return is for, from what is selected now: the selected customer,
 * else the customer of the first selected order. An anonymous order has no
 * customer account, only the email given at checkout.
 */
export const resolveRequestor = (
  selectedCustomer: Customer | null,
  selectedOrders: readonly Order[]
): ReturnRequestor => {
  if (selectedCustomer) {
    return {
      kind: 'customer',
      customerId: selectedCustomer.id,
      firstName: selectedCustomer.firstName,
      lastName: selectedCustomer.lastName,
      email: selectedCustomer.contactEmail,
    }
  }
  const [first] = selectedOrders
  if (!first) {
    return { kind: 'none' }
  }
  if (isAnonymousOrder(first)) {
    return { kind: 'anonymous', email: first.customer.email }
  }
  return {
    kind: 'customer',
    customerId: first.customer.id,
    firstName: first.customer.firstName,
    lastName: first.customer.lastName,
    email: first.customer.email,
  }
}

/** The `requestor` the create call sends for that requestor. */
export const toRequestorPayload = (
  requestor: ReturnRequestor
): ReturnForm['requestor'] => {
  switch (requestor.kind) {
    case 'customer':
      return { customerId: requestor.customerId, email: '' }
    case 'anonymous':
      return { customerId: '', anonymous: true, email: requestor.email }
    default:
      return { customerId: '', email: '' }
  }
}

/** Name of a customer requestor; the email, then the id, when there is no name. */
export const requestorDisplayName = (requestor: ReturnRequestor): string => {
  if (requestor.kind === 'none') {
    return ''
  }
  if (requestor.kind === 'anonymous') {
    return requestor.email
  }
  const name = [requestor.firstName, requestor.lastName]
    .filter(Boolean)
    .join(' ')
  return name || requestor.email || requestor.customerId
}

/** Name of the registered customer who placed the order, as `requestorDisplayName` shows it. */
export const orderCustomerName = (order: Order): string =>
  requestorDisplayName({
    kind: 'customer',
    customerId: order.customer.id,
    firstName: order.customer.firstName,
    lastName: order.customer.lastName,
    email: order.customer.email,
  })

/**
 * Whether an order can join a return started with `first`: the same customer
 * (for anonymous orders, the same email) and, when `first` has one, the same
 * site. The order list filters on the same rule.
 */
export const canShareReturn = (first: Order, order: Order): boolean => {
  const sameRequestor = isAnonymousOrder(first)
    ? isAnonymousOrder(order) && order.customer.email === first.customer.email
    : order.customer.id === first.customer.id
  return sameRequestor && (!first.siteCode || order.siteCode === first.siteCode)
}

/**
 * The new selection, reduced to orders one return can hold. The first order
 * that was already selected and stays selected sets the rule, else the first
 * order of the new selection. Covers "select all" and a second pick made
 * before the narrowed list has loaded.
 */
export const keepOrdersOfOneReturn = (
  next: readonly Order[],
  previous: readonly Order[]
): Order[] => {
  const nextIds = new Set(next.map((order) => order.id))
  const first =
    previous.find((order) => nextIds.has(order.id)) ??
    (next.length > 0 ? next[0] : undefined)
  if (!first) {
    return []
  }
  return next.filter((order) => canShareReturn(first, order))
}

/** Chosen lines of the given orders only; lines of any other order are dropped. */
export const keepEntriesOfOrders = (
  entriesByOrder: ReadonlyMap<string, ReturnEntry[]>,
  orders: readonly Order[]
): Map<string, ReturnEntry[]> => {
  const orderIds = new Set(orders.map((order) => order.id))
  return new Map(
    [...entriesByOrder].filter(([orderId]) => orderIds.has(orderId))
  )
}

/** The orders the create call sends: selected orders with at least one chosen line, in selection order. */
export const buildReturnOrders = (
  entriesByOrder: ReadonlyMap<string, ReturnEntry[]>,
  selectedOrders: readonly Order[]
): ReturnOrder[] =>
  selectedOrders.flatMap((order) => {
    const entries = entriesByOrder.get(order.id) ?? []
    if (entries.length === 0) {
      return []
    }
    return [
      {
        id: order.id,
        items: entries.map(
          (entry) =>
            ({
              id: entry.id,
              quantity: entry.quantity,
              reason: entry.reason,
            }) as ReturnOrderItem
        ),
      },
    ]
  })

const equalTo = (value: string): DataTableFilterMetaData => ({
  value,
  matchMode: 'equals',
})

/**
 * Filters for the order list. Without a customer and a selected order every
 * order is listed. Once an order is selected, only orders that one return can
 * hold together stay: the same customer (for anonymous orders, the same
 * email) and the same site as that first order (`canShareReturn`).
 * `anonymousOnly` lists only anonymous orders while nothing narrows the list;
 * a customer-name filter is dropped then, as anonymous orders have no name.
 */
export const buildOrderListFilters = (
  filters: DataTableFilterMeta | undefined,
  selectedCustomer: Customer | null,
  selectedOrders: readonly Order[],
  anonymousOnly = false
): DataTableFilterMeta => {
  const next: DataTableFilterMeta = { ...filters }
  const [first] = selectedOrders
  if (anonymousOnly && !selectedCustomer && !first) {
    delete next['customer.name']
    next['customer.id'] = equalTo(ANONYMOUS_CUSTOMER_ID)
    return next
  }
  if (selectedCustomer) {
    next['customer.id'] = equalTo(selectedCustomer.id)
  } else if (first) {
    next['customer.id'] = equalTo(first.customer.id)
    if (isAnonymousOrder(first)) {
      next['customer.email'] = equalTo(first.customer.email)
    }
  }
  if (first?.siteCode) {
    next.siteCode = equalTo(first.siteCode)
  }
  return next
}
