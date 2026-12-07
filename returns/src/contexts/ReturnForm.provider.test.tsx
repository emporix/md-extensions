/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { AxiosError, AxiosHeaders } from 'axios'

import i18n from '../translations/i18n'
import { ReturnFormProvider, useReturnForm } from './ReturnForm.provider'
import { stubLocation } from '../test/stubLocation'
import ReturnAddOrders from '../components/returns/ReturnAddOrders'
import ReturnAddProducts from '../components/returns/ReturnAddProducts'
import { ANONYMOUS_CUSTOMER_ID } from '../helpers/returnWizard.helpers'
import type { Customer } from '../models/Customer.model'
import type { Order } from '../models/Order.model'
import type { ReturnEntry } from '../models/Returns.model'

const api = vi.hoisted(() => ({
  createReturn: vi.fn(),
  getSingleConfiguration: vi.fn(),
  syncOrders: vi.fn(),
}))

vi.mock('../hooks/api/returns', () => ({
  useReturnsApi: () => ({ createReturn: api.createReturn }),
}))
vi.mock('../hooks/api/configuration', () => ({
  useConfigurationApi: () => ({
    getSingleConfiguration: api.getSingleConfiguration,
  }),
}))
vi.mock('../hooks/api/customers', () => ({
  useCustomerApi: () => ({
    syncCustomers: async () => ({ values: [], totalRecords: 0 }),
    syncCustomer: async () => undefined,
  }),
}))
vi.mock('../hooks/api/orders', () => ({
  useOrdersApi: () => ({ syncOrdersNotSiteSpecific: api.syncOrders }),
}))
vi.mock('../hooks/useCustomNavigate', () => ({
  default: () => ({ navigate: vi.fn() }),
}))
vi.mock('../context/UIBlocker', () => ({
  useUIBlocker: () => ({ blockPanel: vi.fn() }),
}))
vi.mock('../context/PermissionsProvider', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))
vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return {
    ...actual,
    useToast: () => ({ showSuccess: vi.fn(), showError: vi.fn() }),
  }
})

const entry = (id: string, unitPrice: number, code = ''): ReturnEntry => ({
  id,
  amount: 1,
  quantity: 1,
  unitPrice,
  totalPrice: unitPrice,
  product: { id: `P-${id}`, name: `Product ${id}` },
  reason: { code, details: '' },
})

const order = (
  id: string,
  customer: Order['customer'],
  siteCode: string
): Order => ({ id, customer, currency: 'EUR', siteCode, entries: [] })

const ann = {
  id: 'C-1',
  firstName: 'Ann',
  lastName: 'Lee',
  email: 'ann@example.com',
}
const annFirstOrder = order('O-1', ann, 'DE')
const annSecondOrder = order('O-3', ann, 'DE')
const guestOrder = order(
  'O-2',
  { id: ANONYMOUS_CUSTOMER_ID, email: 'guest@example.com' },
  'AT'
)
const bob: Customer = { id: 'C-9', firstName: 'Bob', lastName: 'Ray' }
const bobOrder = order('O-5', { id: 'C-9', email: 'bob@example.com' }, 'DE')

const reasonList = [
  { code: 'DAMAGED', name: { en: 'Damaged item' } },
  { code: 'WRONG_ITEM', name: { en: 'Wrong item' } },
]

const wizard: { current?: ReturnType<typeof useReturnForm> } = {}
const Capture = () => {
  wizard.current = useReturnForm()
  return null
}
const context = () => {
  if (!wizard.current) {
    throw new Error('The wizard is not mounted')
  }
  return wizard.current
}

/** The steps stay mounted together, as on the create page. */
const renderWizard = ({ withOrdersStep = false } = {}) =>
  render(
    <MemoryRouter>
      <ReturnFormProvider>
        <Capture />
        {withOrdersStep && <ReturnAddOrders isActive />}
        <ReturnAddProducts />
        <ReturnAddProducts review />
      </ReturnFormProvider>
    </MemoryRouter>
  )

const pickOrders = (orders: Order[]) =>
  act(() => {
    context().toggleOrder(orders)
  })

const chooseLines = (orderId: string, entries: ReturnEntry[]) =>
  act(() => {
    context().selectProduct(orderId, entries)
  })

const chooseHeaderReason = async (label: string) => {
  await waitFor(() =>
    expect(screen.getAllByTestId('code-input-control')).toHaveLength(2)
  )
  fireEvent.click(screen.getAllByTestId('code-input-control')[0])
  // CL Dropdown selects an option on mouse down.
  fireEvent.mouseDown(
    within(screen.getByTestId('code-input-panel')).getByText(label)
  )
}

const save = async () => {
  await act(async () => {
    await context().onSubmit()
  })
}

const sentReturn = () => {
  expect(api.createReturn).toHaveBeenCalledTimes(1)
  return api.createReturn.mock.calls[0][0]
}

const notFound = () =>
  new AxiosError('missing', '404', undefined, undefined, {
    status: 404,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

beforeEach(async () => {
  await i18n.changeLanguage('en')
  api.syncOrders.mockResolvedValue({ values: [], totalRecords: 0 })
  api.createReturn.mockResolvedValue({ id: 'R-1' })
  api.getSingleConfiguration.mockResolvedValue({
    key: 'return_reasons',
    value: reasonList,
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  wizard.current = undefined
})

describe('ReturnFormProvider', () => {
  it("opens an order's customer from the products step with Back leading here", async () => {
    renderWizard()
    await pickOrders([annFirstOrder])
    const location = stubLocation({ hash: '#/add' })
    try {
      fireEvent.click(screen.getAllByTestId('edit-button')[0])

      expect(location.assign).toHaveBeenCalledWith(
        `/apps/management/customers#/${annFirstOrder.customer.id}?backTo=%2Fapps%2Fmanagement%2Freturns%23%2Fadd`
      )
    } finally {
      location.restore()
    }
  })

  it('creates the return for the customer of a registered order picked without a customer', async () => {
    renderWizard()
    await pickOrders([annFirstOrder])
    await chooseLines('O-1', [entry('E-1', 10, 'WRONG_ITEM')])
    await chooseHeaderReason('DAMAGED - Damaged item')

    expect(screen.getByTestId('review-requestor').textContent).toBe('Ann Lee')
    await save()

    expect(sentReturn()).toEqual(
      expect.objectContaining({
        requestor: { customerId: 'C-1', email: '' },
        reason: { code: 'DAMAGED', details: '' },
        orders: [
          {
            id: 'O-1',
            items: [
              {
                id: 'E-1',
                quantity: 1,
                reason: { code: 'WRONG_ITEM', details: '' },
              },
            ],
          },
        ],
      })
    )
  })

  it('creates an anonymous return with the email of an anonymous order', async () => {
    renderWizard()
    await pickOrders([guestOrder])
    await chooseLines('O-2', [entry('E-2', 5)])
    await chooseHeaderReason('WRONG_ITEM - Wrong item')

    expect(screen.getByTestId('review-requestor').textContent).toBe(
      'Anonymous (guest@example.com)'
    )
    await save()

    expect(sentReturn().requestor).toEqual({
      customerId: '',
      anonymous: true,
      email: 'guest@example.com',
    })
  })

  it('leaves a deselected order out of the return and its total', async () => {
    renderWizard()
    await pickOrders([annFirstOrder, annSecondOrder])
    await chooseLines('O-1', [entry('E-1', 10)])
    await chooseLines('O-3', [entry('E-3', 4)])
    expect(context().totalPrice).toBe(14)

    await pickOrders([annSecondOrder])
    await chooseHeaderReason('DAMAGED - Damaged item')

    expect(context().totalPrice).toBe(4)
    expect(screen.queryByText('O-1')).toBeNull()
    await save()
    expect(sentReturn().orders).toEqual([
      {
        id: 'O-3',
        items: [{ id: 'E-3', quantity: 1, reason: { code: '', details: '' } }],
      },
    ])
  })

  it('creates the return for a customer chosen after an anonymous order', async () => {
    renderWizard({ withOrdersStep: true })
    await pickOrders([guestOrder])
    await chooseLines('O-2', [entry('E-2', 5)])

    await act(() => {
      context().selectCustomer(bob)
    })
    await pickOrders([bobOrder])
    await chooseLines('O-5', [entry('E-5', 7)])
    await chooseHeaderReason('DAMAGED - Damaged item')
    await save()

    const sent = sentReturn()
    expect(sent.requestor).toEqual({ customerId: 'C-9', email: '' })
    expect(sent.orders.map((returned: { id: string }) => returned.id)).toEqual([
      'O-5',
    ])
  })

  it('offers the configured reasons in order and keeps the details free text', async () => {
    renderWizard()
    await pickOrders([annFirstOrder])
    await chooseLines('O-1', [entry('E-1', 10)])
    await waitFor(() =>
      expect(screen.getAllByTestId('code-input-control')).toHaveLength(2)
    )

    fireEvent.click(screen.getAllByTestId('code-input-control')[0])
    expect(
      within(screen.getByTestId('code-input-panel'))
        .getAllByRole('option')
        .map((option) => option.textContent)
    ).toEqual(['DAMAGED - Damaged item', 'WRONG_ITEM - Wrong item'])
    fireEvent.mouseDown(
      within(screen.getByTestId('code-input-panel')).getByText(
        'DAMAGED - Damaged item'
      )
    )
    fireEvent.change(screen.getAllByLabelText('Reason details')[0], {
      target: { value: 'Box torn' },
    })
    await save()

    expect(sentReturn().reason).toEqual({
      code: 'DAMAGED',
      details: 'Box torn',
    })
  })

  it('shows the chosen reason on the review step without letting it change', async () => {
    renderWizard()
    await pickOrders([annFirstOrder])
    await chooseHeaderReason('DAMAGED - Damaged item')

    const reviewControl = screen.getAllByTestId('code-input-control')[1]
    expect(reviewControl.textContent).toContain('DAMAGED - Damaged item')
    const openPanels = screen.queryAllByTestId('code-input-panel').length
    fireEvent.click(reviewControl)
    expect(screen.queryAllByTestId('code-input-panel')).toHaveLength(openPanels)
  })

  it('keeps free-text reason codes when the tenant has no reason list', async () => {
    api.getSingleConfiguration.mockRejectedValue(notFound())
    renderWizard()
    await pickOrders([annFirstOrder])
    await chooseLines('O-1', [entry('E-1', 10)])
    await waitFor(() => expect(api.getSingleConfiguration).toHaveBeenCalled())

    expect(screen.queryByTestId('code-input-control')).toBeNull()
    fireEvent.change(screen.getAllByLabelText('Reason code')[0], {
      target: { value: 'R-17' },
    })
    await save()

    expect(sentReturn().reason).toEqual({ code: 'R-17', details: '' })
  })

  it('keeps only orders that fit one return when several are selected at once', async () => {
    const annOtherSite = order('O-4', ann, 'AT')
    renderWizard()
    await pickOrders([
      annFirstOrder,
      guestOrder,
      annSecondOrder,
      annOtherSite,
      bobOrder,
    ])

    expect(context().selectedOrders.map((kept) => kept.id)).toEqual([
      'O-1',
      'O-3',
    ])
    await chooseLines('O-1', [entry('E-1', 10)])
    await chooseLines('O-3', [entry('E-3', 4)])
    await chooseHeaderReason('DAMAGED - Damaged item')
    await save()

    const sent = sentReturn()
    expect(sent.requestor).toEqual({ customerId: 'C-1', email: '' })
    expect(sent.orders.map((returned: { id: string }) => returned.id)).toEqual([
      'O-1',
      'O-3',
    ])
  })

  it('ignores an order of another customer once a customer is selected', async () => {
    renderWizard()
    await act(() => {
      context().selectCustomer(bob)
    })

    // A row of the previous list can still be on screen until the new list loads.
    await pickOrders([annFirstOrder])
    expect(context().selectedOrders).toEqual([])

    await pickOrders([bobOrder])
    expect(context().selectedOrders).toEqual([bobOrder])
  })

  it('drops an order list that was requested before the customer changed', async () => {
    let answerOlder: (value: unknown) => void = () => undefined
    api.syncOrders.mockImplementationOnce(
      () => new Promise((resolve) => (answerOlder = resolve))
    )
    renderWizard()

    let older: Promise<unknown> = Promise.resolve()
    act(() => {
      older = context().fetchCustomerOrders({ currentPage: 1 })
    })
    await act(() => {
      context().selectCustomer(bob)
    })
    await act(async () => {
      answerOlder({ values: [annFirstOrder], totalRecords: 1 })
      await older
    })

    expect(context().orders).toEqual([])
  })

  it("ignores a second pick of another customer's order", async () => {
    renderWizard()
    await pickOrders([annFirstOrder])
    await pickOrders([annFirstOrder, bobOrder])

    expect(context().selectedOrders).toEqual([annFirstOrder])
  })

  it('shows the newest order list when an older request answers last', async () => {
    let answerOlder: (value: unknown) => void = () => undefined
    api.syncOrders
      .mockImplementationOnce(
        () => new Promise((resolve) => (answerOlder = resolve))
      )
      .mockResolvedValueOnce({ values: [annFirstOrder], totalRecords: 1 })
    renderWizard()

    let older: Promise<unknown> = Promise.resolve()
    await act(async () => {
      older = context().fetchCustomerOrders({ currentPage: 1 })
      await context().fetchCustomerOrders({ currentPage: 1 })
    })
    await act(async () => {
      answerOlder({ values: [guestOrder, bobOrder], totalRecords: 2 })
      await older
    })

    expect(context().orders).toEqual([annFirstOrder])
    expect(context().totalOrdersCount).toBe(1)
  })
})
