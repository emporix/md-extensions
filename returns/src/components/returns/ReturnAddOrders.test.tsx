/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'

import i18n from '../../translations/i18n'
import ReturnAddOrders from './ReturnAddOrders'
import {
  ANONYMOUS_CUSTOMER_ID,
  resolveRequestor,
} from '../../helpers/returnWizard.helpers'
import type { Customer } from '../../models/Customer.model'
import type { Order } from '../../models/Order.model'

const registeredOrder: Order = {
  id: 'O-1',
  customer: {
    id: 'C-1',
    firstName: 'Ann',
    lastName: 'Lee',
    email: 'ann@example.com',
  },
  currency: 'EUR',
  siteCode: 'DE',
  entries: [],
}
const anonymousOrder: Order = {
  id: 'O-2',
  customer: { id: ANONYMOUS_CUSTOMER_ID, email: 'guest@example.com' },
  currency: 'EUR',
  siteCode: 'AT',
  entries: [],
}

const wizard = vi.hoisted(() => ({
  fetchCustomerOrders: vi.fn(),
  cancelOrderRequests: vi.fn(),
  toggleOrder: vi.fn(),
  selectedOrders: [] as Order[],
  selectedCustomer: null as Customer | null,
  totalOrdersCount: 2,
}))

vi.mock('../../contexts/ReturnForm.provider', () => ({
  useReturnForm: () => ({
    isLoading: false,
    orders: [registeredOrder, anonymousOrder],
    selectedOrders: wizard.selectedOrders,
    selectedCustomer: wizard.selectedCustomer,
    requestor: resolveRequestor(wizard.selectedCustomer, wizard.selectedOrders),
    toggleOrder: wizard.toggleOrder,
    totalOrdersCount: wizard.totalOrdersCount,
    fetchCustomerOrders: wizard.fetchCustomerOrders,
    cancelOrderRequests: wizard.cancelOrderRequests,
  }),
}))
vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))
// Site DE has a name; site AT is not in the list, so its code is shown.
vi.mock('../../context/SitesProvider', () => ({
  useSites: () => ({ sites: [{ code: 'DE', name: 'Germany' }] }),
}))

const tree = () => (
  <MemoryRouter>
    <ReturnAddOrders isActive />
  </MemoryRouter>
)

const lastRequest = () => {
  const [request] = wizard.fetchCustomerOrders.mock.lastCall ?? []
  return request
}

const lastRequestFilters = () => lastRequest()?.filters

const rowOf = (orderId: string) =>
  screen
    .getAllByRole('row')
    .find((row) => row.textContent?.includes(orderId)) as HTMLElement

beforeEach(async () => {
  await i18n.changeLanguage('en')
  wizard.selectedOrders = []
  wizard.selectedCustomer = null
  wizard.totalOrdersCount = 2
  wizard.fetchCustomerOrders.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('ReturnAddOrders', () => {
  it('lists the orders of all customers when no customer is selected', async () => {
    render(tree())

    await waitFor(() => expect(wizard.fetchCustomerOrders).toHaveBeenCalled())
    expect(lastRequestFilters()).toEqual({})
    // The hint is an info banner above the list, not a table title.
    expect(screen.getByTestId('orders-list-info').textContent).toContain(
      'Customer not selected - orders of all customers are visible'
    )
    expect(
      within(screen.getByRole('table')).queryByText(
        'Customer not selected - orders of all customers are visible'
      )
    ).toBeNull()
  })

  it("filters the orders by the customer's name", async () => {
    render(tree())
    await waitFor(() => expect(wizard.fetchCustomerOrders).toHaveBeenCalled())

    const filterRow = screen.getAllByRole('row')[1]
    // Order number, customer, email: the customer filter is the second one.
    fireEvent.change(within(filterRow).getAllByRole('textbox')[1], {
      target: { value: 'Lee' },
    })

    // The table applies a typed filter after a short delay.
    await waitFor(
      () =>
        expect(lastRequestFilters()?.['customer.name']).toEqual({
          value: 'Lee',
          matchMode: 'contains',
        }),
      { timeout: 3000 }
    )
  })

  it('marks anonymous orders and names the customer of registered ones', () => {
    render(tree())

    expect(within(rowOf('O-1')).getByText('Ann Lee')).toBeTruthy()
    expect(within(rowOf('O-1')).queryByTestId('anonymous-order-O-1')).toBeNull()
    expect(
      within(rowOf('O-2')).getByTestId('anonymous-order-O-2').textContent
    ).toMatch(/anonymous/i)
  })

  it('reports the order the operator picks', () => {
    render(tree())

    fireEvent.click(within(rowOf('O-1')).getByRole('checkbox'))

    expect(wizard.toggleOrder).toHaveBeenLastCalledWith([registeredOrder])
  })

  it("narrows to the picked registered order's customer and site", async () => {
    const { rerender } = render(tree())
    wizard.selectedOrders = [registeredOrder]
    rerender(tree())

    await waitFor(() =>
      expect(lastRequestFilters()).toEqual({
        'customer.id': { value: 'C-1', matchMode: 'equals' },
        siteCode: { value: 'DE', matchMode: 'equals' },
      })
    )
    expect(screen.getByTestId('orders-list-info').textContent).toBe(
      "Ann Lee's orders - Germany"
    )
  })

  it("narrows to anonymous orders with the picked order's email and site", async () => {
    const { rerender } = render(tree())
    wizard.selectedOrders = [anonymousOrder]
    rerender(tree())

    await waitFor(() =>
      expect(lastRequestFilters()).toEqual({
        'customer.id': { value: ANONYMOUS_CUSTOMER_ID, matchMode: 'equals' },
        'customer.email': { value: 'guest@example.com', matchMode: 'equals' },
        siteCode: { value: 'AT', matchMode: 'equals' },
      })
    )
    expect(screen.getByTestId('orders-list-info').textContent).toBe(
      'Anonymous orders of guest@example.com - AT'
    )
  })

  it('lists all orders again once every order is deselected', async () => {
    wizard.selectedOrders = [registeredOrder]
    const { rerender } = render(tree())
    await waitFor(() =>
      expect(lastRequestFilters()).toHaveProperty('customer.id')
    )

    wizard.selectedOrders = []
    rerender(tree())

    await waitFor(() => expect(lastRequestFilters()).toEqual({}))
    expect(
      screen.getByText(
        'Customer not selected - orders of all customers are visible'
      )
    ).toBeTruthy()
  })

  it('shows the first page of the narrowed list after a pick on a later page', async () => {
    wizard.totalOrdersCount = 25
    const { rerender } = render(tree())
    await waitFor(() => expect(wizard.fetchCustomerOrders).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: 'Next Page' }))
    await waitFor(() =>
      expect(lastRequest()).toEqual(
        expect.objectContaining({ currentPage: 2, first: 10 })
      )
    )

    wizard.selectedOrders = [registeredOrder]
    rerender(tree())

    await waitFor(() =>
      expect(lastRequest()).toEqual(
        expect.objectContaining({
          currentPage: 1,
          first: 0,
          filters: {
            'customer.id': { value: 'C-1', matchMode: 'equals' },
            siteCode: { value: 'DE', matchMode: 'equals' },
          },
        })
      )
    )
    const narrowedOnLaterPage = wizard.fetchCustomerOrders.mock.calls.filter(
      ([request]) => request.filters['customer.id'] && request.currentPage !== 1
    )
    expect(narrowedOnLaterPage).toEqual([])
    // The page-2 request still in flight must not fill the table meanwhile.
    expect(wizard.cancelOrderRequests).toHaveBeenCalled()
  })

  it("keeps a selected customer's orders", async () => {
    wizard.selectedCustomer = {
      id: 'C-9',
      firstName: 'Bob',
      lastName: 'Ray',
    }
    render(tree())

    await waitFor(() =>
      expect(lastRequestFilters()).toEqual({
        'customer.id': { value: 'C-9', matchMode: 'equals' },
      })
    )
    expect(screen.getByTestId('orders-list-info').textContent).toBe(
      "Bob Ray's orders"
    )
  })
})
