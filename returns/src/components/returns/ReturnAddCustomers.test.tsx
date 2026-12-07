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
import ReturnAddCustomers from './ReturnAddCustomers'
import { stubLocation } from '../../test/stubLocation'
import type { Customer } from '../../models/Customer.model'

const wizard = vi.hoisted(() => ({
  fetchCustomers: vi.fn(),
  selectCustomer: vi.fn(),
  customers: [] as Customer[],
}))

vi.mock('../../contexts/ReturnForm.provider', () => ({
  useReturnForm: () => ({
    isLoading: false,
    customers: wizard.customers,
    selectedCustomer: null,
    selectCustomer: wizard.selectCustomer,
    totalCustomers: wizard.customers.length,
    fetchCustomers: wizard.fetchCustomers,
  }),
}))
vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

const renderStep = () =>
  render(
    <MemoryRouter>
      <ReturnAddCustomers />
    </MemoryRouter>
  )

beforeEach(async () => {
  await i18n.changeLanguage('en')
  wizard.customers = [
    {
      id: 'C-1',
      firstName: 'Ann',
      lastName: 'Lee',
      contactEmail: 'ann@example.com',
    },
  ]
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('ReturnAddCustomers', () => {
  it('opens a customer with Back leading to this wizard step', () => {
    const location = stubLocation({ hash: '#/add' })
    try {
      renderStep()
      fireEvent.click(screen.getByTestId('edit-button'))

      expect(location.assign).toHaveBeenCalledWith(
        '/apps/management/customers#/C-1?backTo=%2Fapps%2Fmanagement%2Freturns%23%2Fadd'
      )
    } finally {
      location.restore()
    }
  })

  it('has plain filter fields without a match-mode menu or a clear button', async () => {
    renderStep()
    await waitFor(() =>
      expect(screen.getAllByRole('row').length).toBeGreaterThan(1)
    )

    const filterRow = screen.getAllByRole('row')[1]
    expect(within(filterRow).queryAllByRole('button')).toEqual([])
  })

  it("shows each customer's email", async () => {
    renderStep()

    expect(
      screen
        .getAllByRole('columnheader')
        .some((header) => header.textContent?.includes('Email'))
    ).toBe(true)
    expect(await screen.findByText('ann@example.com')).toBeTruthy()
  })

  it('filters the customers by part of their email', async () => {
    renderStep()
    await screen.findByText('ann@example.com')

    const emailFilter = within(screen.getByRole('table')).getAllByRole(
      'textbox'
    )[2]
    fireEvent.change(emailFilter, { target: { value: 'ann@' } })

    await waitFor(() =>
      expect(wizard.fetchCustomers).toHaveBeenLastCalledWith(
        expect.objectContaining({
          filters: expect.objectContaining({
            contactEmail: expect.objectContaining({ value: 'ann@' }),
          }),
        })
      )
    )
    const [request] = wizard.fetchCustomers.mock.lastCall ?? []
    // Matched anywhere in the address, not only at its start.
    expect(request.filters.contactEmail.matchMode).toBe('contains')
  })
})
