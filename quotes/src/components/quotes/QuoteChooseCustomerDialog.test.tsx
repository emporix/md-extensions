/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import i18n from '../../translations/i18n'
import QuoteChooseCustomerDialog from './QuoteChooseCustomerDialog'

const customersApi = vi.hoisted(() => ({
  syncCustomers: vi.fn(),
  syncSiteCustomers: vi.fn(),
}))
const toast = vi.hoisted(() => ({
  showToast: vi.fn(),
  showError: vi.fn(),
  showSuccess: vi.fn(),
}))

vi.mock('../../hooks/api/customers', () => ({
  useCustomerApi: () => customersApi,
}))
/** The scope the quote form passes down as `isSiteScope`. */
const accountScope = { isSite: false }
vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return { ...actual, useToast: () => toast }
})

const elle = {
  id: 'CU1',
  firstName: 'Elle',
  lastName: 'Jonson',
  contactEmail: 'elle@x.io',
  active: true,
}
const tom = {
  id: 'CU2',
  firstName: 'Tom',
  lastName: 'Fox',
  contactEmail: 'tom@x.io',
  active: false,
  siteCode: 'dealer_a',
}

const renderDialog = (siteCode?: string) => {
  const onHide = vi.fn()
  const onCustomerSelect = vi.fn()
  render(
    <MemoryRouter initialEntries={['/add']}>
      <QuoteChooseCustomerDialog
        onHide={onHide}
        onCustomerSelect={onCustomerSelect}
        siteCode={siteCode}
        isSiteScope={accountScope.isSite}
      />
    </MemoryRouter>
  )
  return { onHide, onCustomerSelect }
}

const addCustomer = () =>
  screen.getByRole('button', { name: 'Add Customer' }) as HTMLButtonElement

describe('QuoteChooseCustomerDialog', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    accountScope.isSite = false
    customersApi.syncCustomers.mockResolvedValue({
      values: [elle, tom],
      totalRecords: 2,
    })
    customersApi.syncSiteCustomers.mockResolvedValue({
      values: [elle, tom],
      totalRecords: 2,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('lists the customers page by page', async () => {
    renderDialog()

    expect(screen.getByText('Available customers')).toBeTruthy()
    expect(await screen.findByText('elle@x.io')).toBeTruthy()
    expect(customersApi.syncCustomers).toHaveBeenCalledWith(
      expect.objectContaining({ currentPage: 1, rows: 10 })
    )
    expect(addCustomer().disabled).toBe(true)
  })

  it('lists only the customers of the quote site when the account scope is SITE', async () => {
    accountScope.isSite = true
    renderDialog('main')

    expect(await screen.findByText('elle@x.io')).toBeTruthy()
    expect(customersApi.syncSiteCustomers).toHaveBeenLastCalledWith(
      expect.objectContaining({ currentPage: 1, rows: 10 }),
      'main'
    )
    expect(customersApi.syncCustomers).not.toHaveBeenCalled()
  })

  it('sends a column filter with the site filter when the account scope is SITE', async () => {
    accountScope.isSite = true
    renderDialog('main')
    await screen.findByText('elle@x.io')

    const filterInputs = screen
      .getAllByRole('textbox')
      .filter((element) => element.closest('thead'))
    fireEvent.change(filterInputs[0], { target: { value: 'El' } })

    await waitFor(() =>
      expect(customersApi.syncSiteCustomers).toHaveBeenLastCalledWith(
        expect.objectContaining({
          filters: expect.objectContaining({
            firstName: expect.objectContaining({ value: 'El' }),
          }),
        }),
        'main'
      )
    )
  })

  it('keeps the site-filtered list when the unfiltered one answers last', async () => {
    let answerUnfiltered: (value: unknown) => void = () => undefined
    customersApi.syncCustomers.mockReturnValue(
      new Promise((resolve) => {
        answerUnfiltered = resolve
      })
    )
    customersApi.syncSiteCustomers.mockResolvedValue({
      values: [elle],
      totalRecords: 1,
    })
    const dialog = () => (
      <MemoryRouter initialEntries={['/add']}>
        <QuoteChooseCustomerDialog
          onHide={vi.fn()}
          siteCode="main"
          isSiteScope={accountScope.isSite}
        />
      </MemoryRouter>
    )
    // The scope is still loading when the dialog opens (tenant scope).
    const { rerender } = render(dialog())
    expect(customersApi.syncCustomers).toHaveBeenCalled()

    // The scope resolves to SITE: the site-filtered list loads.
    accountScope.isSite = true
    rerender(dialog())
    expect(await screen.findByText('elle@x.io')).toBeTruthy()

    // The first, unfiltered request answers late.
    answerUnfiltered({ values: [elle, tom], totalRecords: 2 })
    await waitFor(() =>
      expect(customersApi.syncSiteCustomers).toHaveBeenCalledTimes(1)
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByText('tom@x.io')).toBeNull()
    expect(screen.getByText('elle@x.io')).toBeTruthy()
  })

  it('lists every customer when the account scope is TENANT', async () => {
    renderDialog('main')

    expect(await screen.findByText('elle@x.io')).toBeTruthy()
    expect(customersApi.syncCustomers).toHaveBeenCalled()
    expect(customersApi.syncSiteCustomers).not.toHaveBeenCalled()
  })

  it('shows the owning site of each customer when the account scope is SITE', async () => {
    accountScope.isSite = true
    renderDialog('main')
    await screen.findByText('elle@x.io')

    expect(screen.getByText('Assigned site')).toBeTruthy()
    expect(screen.getByText('dealer_a')).toBeTruthy()
  })

  it('has no owning-site column when the account scope is TENANT', async () => {
    renderDialog()
    await screen.findByText('elle@x.io')

    expect(screen.queryByText('Assigned site')).toBeNull()
    expect(screen.queryByText('dealer_a')).toBeNull()
  })

  it('keeps its height and scrolls only the customer rows', async () => {
    renderDialog()
    await screen.findByText('elle@x.io')

    expect(screen.getByRole('dialog').className).toMatch(/fixedHeight/)
    expect(
      screen
        .getByTestId('quote-choose-customer-dialog')
        .querySelector('[class*="fillHeight"]')
    ).not.toBeNull()
  })

  it('selects one customer, and a second click on it clears it', async () => {
    renderDialog()

    fireEvent.click(await screen.findByText('Elle'))
    expect(addCustomer().disabled).toBe(false)

    fireEvent.click(screen.getByText('Elle'))
    expect(addCustomer().disabled).toBe(true)
  })

  it('adds the selected customer and closes', async () => {
    const { onHide, onCustomerSelect } = renderDialog()

    fireEvent.click(await screen.findByText('Elle'))
    fireEvent.click(screen.getByText('Tom'))
    fireEvent.click(addCustomer())

    expect(onCustomerSelect).toHaveBeenCalledWith(tom)
    expect(onHide).toHaveBeenCalled()
  })

  it('shows an error when the customers cannot be loaded', async () => {
    customersApi.syncCustomers.mockRejectedValue('no permissions')
    renderDialog()

    await waitFor(() =>
      expect(toast.showError).toHaveBeenCalledWith(
        'Error while fetching customers. Please try again later',
        undefined
      )
    )
  })
})
