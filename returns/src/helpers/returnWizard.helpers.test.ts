import { describe, expect, it } from 'vitest'

import {
  ANONYMOUS_CUSTOMER_ID,
  buildOrderListFilters,
  buildReturnOrders,
  canShareReturn,
  keepEntriesOfOrders,
  keepOrdersOfOneReturn,
  orderCustomerName,
  requestorDisplayName,
  resolveRequestor,
  toRequestorPayload,
} from './returnWizard.helpers'
import type { Customer } from '../models/Customer.model'
import type { Order } from '../models/Order.model'
import type { ReturnEntry } from '../models/Returns.model'

const order = (
  id: string,
  customer: Order['customer'],
  siteCode?: string
): Order => ({
  id,
  customer,
  currency: 'EUR',
  entries: [],
  ...(siteCode ? { siteCode } : {}),
})

const registeredOrder = order(
  'O-1',
  { id: 'C-1', firstName: 'Ann', lastName: 'Lee', email: 'ann@example.com' },
  'DE'
)
const anonymousOrder = order(
  'O-2',
  { id: ANONYMOUS_CUSTOMER_ID, email: 'guest@example.com' },
  'AT'
)
const customer: Customer = {
  id: 'C-9',
  firstName: 'Bob',
  lastName: 'Ray',
  contactEmail: 'bob@example.com',
}

const entry = (id: string, code = ''): ReturnEntry => ({
  id,
  amount: 2,
  quantity: 1,
  unitPrice: 5,
  totalPrice: 10,
  product: { id: `P-${id}`, name: `Product ${id}` },
  reason: { code, details: '' },
})

describe('resolveRequestor', () => {
  it('is the selected customer, whatever the orders', () => {
    expect(resolveRequestor(customer, [anonymousOrder])).toEqual({
      kind: 'customer',
      customerId: 'C-9',
      firstName: 'Bob',
      lastName: 'Ray',
      email: 'bob@example.com',
    })
  })

  it('is nobody yet without a customer or an order', () => {
    expect(resolveRequestor(null, [])).toEqual({ kind: 'none' })
  })

  it("is the first order's customer when that order is registered", () => {
    expect(resolveRequestor(null, [registeredOrder, anonymousOrder])).toEqual({
      kind: 'customer',
      customerId: 'C-1',
      firstName: 'Ann',
      lastName: 'Lee',
      email: 'ann@example.com',
    })
  })

  it("is anonymous with the first order's email when that order is anonymous", () => {
    expect(resolveRequestor(null, [anonymousOrder])).toEqual({
      kind: 'anonymous',
      email: 'guest@example.com',
    })
  })
})

describe('toRequestorPayload', () => {
  it('sends a customer by id', () => {
    expect(
      toRequestorPayload({ kind: 'customer', customerId: 'C-1', email: 'x' })
    ).toEqual({ customerId: 'C-1', email: '' })
  })

  it('sends an anonymous request with its email', () => {
    expect(
      toRequestorPayload({ kind: 'anonymous', email: 'guest@example.com' })
    ).toEqual({ customerId: '', anonymous: true, email: 'guest@example.com' })
  })

  it('sends an empty requestor when nobody is chosen', () => {
    expect(toRequestorPayload({ kind: 'none' })).toEqual({
      customerId: '',
      email: '',
    })
  })
})

describe('requestorDisplayName', () => {
  it('names a customer', () => {
    expect(
      requestorDisplayName({
        kind: 'customer',
        customerId: 'C-1',
        firstName: 'Ann',
        lastName: 'Lee',
      })
    ).toBe('Ann Lee')
  })

  it('uses the email, then the id, for a customer without a name', () => {
    expect(
      requestorDisplayName({
        kind: 'customer',
        customerId: 'C-1',
        email: 'ann@example.com',
      })
    ).toBe('ann@example.com')
    expect(requestorDisplayName({ kind: 'customer', customerId: 'C-1' })).toBe(
      'C-1'
    )
  })

  it("uses an anonymous requestor's email", () => {
    expect(
      requestorDisplayName({ kind: 'anonymous', email: 'guest@example.com' })
    ).toBe('guest@example.com')
  })

  it('names the customer of a registered order', () => {
    expect(orderCustomerName(registeredOrder)).toBe('Ann Lee')
  })
})

describe('canShareReturn', () => {
  it("joins orders of the same customer on the first order's site", () => {
    expect(
      canShareReturn(
        registeredOrder,
        order('O-5', registeredOrder.customer, 'DE')
      )
    ).toBe(true)
    expect(
      canShareReturn(
        registeredOrder,
        order('O-6', registeredOrder.customer, 'AT')
      )
    ).toBe(false)
  })

  it('keeps out an order of another customer or an anonymous order', () => {
    expect(
      canShareReturn(
        registeredOrder,
        order('O-7', { id: 'C-2', email: 'ann@example.com' }, 'DE')
      )
    ).toBe(false)
    expect(
      canShareReturn(
        registeredOrder,
        order(
          'O-8',
          { id: ANONYMOUS_CUSTOMER_ID, email: 'ann@example.com' },
          'DE'
        )
      )
    ).toBe(false)
  })

  it('joins anonymous orders only with the same email', () => {
    expect(
      canShareReturn(
        anonymousOrder,
        order('O-9', anonymousOrder.customer, 'AT')
      )
    ).toBe(true)
    expect(
      canShareReturn(
        anonymousOrder,
        order(
          'O-10',
          { id: ANONYMOUS_CUSTOMER_ID, email: 'other@example.com' },
          'AT'
        )
      )
    ).toBe(false)
  })

  it('ignores the site when the first order has none', () => {
    expect(
      canShareReturn(
        order('O-11', registeredOrder.customer),
        order('O-12', registeredOrder.customer, 'DE')
      )
    ).toBe(true)
  })
})

describe('keepOrdersOfOneReturn', () => {
  const sameSite = order('O-3', registeredOrder.customer, 'DE')
  const otherSite = order('O-4', registeredOrder.customer, 'AT')

  it('keeps the orders a select-all can join to its first order', () => {
    expect(
      keepOrdersOfOneReturn(
        [registeredOrder, anonymousOrder, sameSite, otherSite],
        []
      ).map((kept) => kept.id)
    ).toEqual(['O-1', 'O-3'])
  })

  it('drops a second pick that does not fit the order already selected', () => {
    expect(
      keepOrdersOfOneReturn(
        [registeredOrder, anonymousOrder],
        [registeredOrder]
      )
    ).toEqual([registeredOrder])
  })

  it('follows the earliest order that stays selected', () => {
    expect(
      keepOrdersOfOneReturn(
        [anonymousOrder, registeredOrder],
        [registeredOrder]
      )
    ).toEqual([registeredOrder])
    expect(
      keepOrdersOfOneReturn([sameSite], [registeredOrder, sameSite])
    ).toEqual([sameSite])
  })

  it('keeps nothing when nothing is selected', () => {
    expect(keepOrdersOfOneReturn([], [registeredOrder])).toEqual([])
  })
})

describe('keepEntriesOfOrders', () => {
  it('drops the lines of orders that are no longer selected', () => {
    const entries = new Map([
      ['O-1', [entry('E-1')]],
      ['O-2', [entry('E-2')]],
    ])
    expect([...keepEntriesOfOrders(entries, [anonymousOrder])]).toEqual([
      ['O-2', [entry('E-2')]],
    ])
    expect(entries.size).toBe(2)
  })
})

describe('buildReturnOrders', () => {
  it('sends the chosen lines of selected orders, in selection order', () => {
    const entries = new Map([
      ['O-1', [entry('E-1', 'DAMAGED')]],
      ['O-2', [entry('E-2'), entry('E-3', 'WRONG_ITEM')]],
    ])
    expect(
      buildReturnOrders(entries, [anonymousOrder, registeredOrder])
    ).toEqual([
      {
        id: 'O-2',
        items: [
          { id: 'E-2', quantity: 1, reason: { code: '', details: '' } },
          {
            id: 'E-3',
            quantity: 1,
            reason: { code: 'WRONG_ITEM', details: '' },
          },
        ],
      },
      {
        id: 'O-1',
        items: [
          { id: 'E-1', quantity: 1, reason: { code: 'DAMAGED', details: '' } },
        ],
      },
    ])
  })

  it('leaves out lines of orders that are not selected', () => {
    const entries = new Map([['O-1', [entry('E-1')]]])
    expect(buildReturnOrders(entries, [anonymousOrder])).toEqual([])
  })

  it('leaves out a selected order without chosen lines', () => {
    const entries = new Map([['O-1', [] as ReturnEntry[]]])
    expect(buildReturnOrders(entries, [registeredOrder])).toEqual([])
  })
})

describe('buildOrderListFilters', () => {
  const typed = { id: { value: '10', matchMode: 'contains' } }

  it('lists every order without a customer or a selected order', () => {
    expect(buildOrderListFilters(typed, null, [])).toEqual(typed)
    expect(buildOrderListFilters(undefined, null, [])).toEqual({})
  })

  it('lists only anonymous orders when asked and drops a customer-name filter', () => {
    const withName = {
      ...typed,
      'customer.name': { value: 'Lee', matchMode: 'contains' },
    }
    expect(buildOrderListFilters(withName, null, [], true)).toEqual({
      ...typed,
      'customer.id': { value: 'ANONYMOUS', matchMode: 'equals' },
    })
  })

  it('lets a selected customer or order narrow the list over anonymous-only', () => {
    expect(buildOrderListFilters(undefined, customer, [], true)).toEqual({
      'customer.id': { value: 'C-9', matchMode: 'equals' },
    })
    const picked = buildOrderListFilters(
      undefined,
      null,
      [registeredOrder],
      true
    )
    expect(picked['customer.id']).toEqual({
      value: registeredOrder.customer.id,
      matchMode: 'equals',
    })
  })

  it("keeps a selected customer's orders", () => {
    expect(buildOrderListFilters(typed, customer, [])).toEqual({
      ...typed,
      'customer.id': { value: 'C-9', matchMode: 'equals' },
    })
  })

  it("narrows to the first registered order's customer and site", () => {
    expect(buildOrderListFilters(typed, null, [registeredOrder])).toEqual({
      ...typed,
      'customer.id': { value: 'C-1', matchMode: 'equals' },
      siteCode: { value: 'DE', matchMode: 'equals' },
    })
  })

  it("narrows to anonymous orders with the first order's email and site", () => {
    expect(buildOrderListFilters(undefined, null, [anonymousOrder])).toEqual({
      'customer.id': { value: ANONYMOUS_CUSTOMER_ID, matchMode: 'equals' },
      'customer.email': { value: 'guest@example.com', matchMode: 'equals' },
      siteCode: { value: 'AT', matchMode: 'equals' },
    })
  })

  it("adds the first order's site to a selected customer", () => {
    expect(
      buildOrderListFilters(undefined, customer, [
        order('O-3', { id: 'C-9', email: 'bob@example.com' }, 'CH'),
      ])
    ).toEqual({
      'customer.id': { value: 'C-9', matchMode: 'equals' },
      siteCode: { value: 'CH', matchMode: 'equals' },
    })
  })

  it('narrows by customer only when the first order has no site', () => {
    expect(
      buildOrderListFilters(undefined, null, [
        order('O-4', { id: 'C-1', email: 'ann@example.com' }),
      ])
    ).toEqual({ 'customer.id': { value: 'C-1', matchMode: 'equals' } })
  })

  it('does not change the typed filters', () => {
    const filters = structuredClone(typed)
    buildOrderListFilters(filters, null, [anonymousOrder])
    expect(filters).toEqual(typed)
  })
})
