/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'

import i18n from '../../translations/i18n'
import ReturnAddProductsExpansion from './ReturnAddProductsExpansion'
import type { Order } from '../../models/Order.model'
import type { ReturnEntry, ReturnReason } from '../../models/Returns.model'

const wizard = vi.hoisted(() => ({
  reasons: [] as ReturnReason[],
}))

vi.mock('../../contexts/ReturnForm.provider', () => ({
  useReturnForm: () => ({
    selectedEntriesMap: new Map(),
    reasons: wizard.reasons,
  }),
}))

const order: Order = {
  id: 'O-1',
  customer: { id: 'C-1', email: 'ann@example.com' },
  currency: 'EUR',
  entries: [
    {
      id: 'E-1',
      amount: 2,
      unitPrice: 5,
      totalPrice: 10,
      product: { id: 'P-1', name: 'Mug' },
    },
    {
      id: 'E-2',
      amount: 1,
      unitPrice: 3,
      totalPrice: 3,
      product: { id: 'P-2', name: 'Plate' },
    },
  ],
}

const rowOf = (text: string) =>
  screen
    .getAllByRole('row')
    .find((row) => row.textContent?.includes(text)) as HTMLElement

const lastSelection = (onSelect: ReturnType<typeof vi.fn>) =>
  (onSelect.mock.lastCall?.[1] ?? []) as ReturnEntry[]

beforeEach(async () => {
  await i18n.changeLanguage('en')
  wizard.reasons = [
    { code: 'DAMAGED', name: { en: 'Damaged item' } },
    { code: 'WRONG_ITEM', name: { en: 'Wrong item' } },
  ]
})

afterEach(() => {
  cleanup()
})

describe('ReturnAddProductsExpansion', () => {
  it('offers the reason list for a selected line and reports the chosen code', () => {
    const onSelect = vi.fn()
    render(<ReturnAddProductsExpansion order={order} onSelect={onSelect} />)

    fireEvent.click(within(rowOf('Mug')).getByRole('checkbox'))
    expect(lastSelection(onSelect).map((entry) => entry.id)).toEqual(['E-1'])

    fireEvent.click(screen.getByTestId('reason-code-E-1-control'))
    const panel = screen.getByTestId('reason-code-E-1-panel')
    expect(
      within(panel)
        .getAllByRole('option')
        .map((option) => option.textContent)
    ).toEqual(['DAMAGED - Damaged item', 'WRONG_ITEM - Wrong item'])
    // CL Dropdown selects an option on mouse down.
    fireEvent.mouseDown(within(panel).getByText('WRONG_ITEM - Wrong item'))

    expect(onSelect).toHaveBeenLastCalledWith('O-1', [
      expect.objectContaining({
        id: 'E-1',
        quantity: 2,
        reason: { code: 'WRONG_ITEM', details: '' },
      }),
    ])
  })

  it('has no reason field on a line that is not selected', () => {
    render(<ReturnAddProductsExpansion order={order} onSelect={vi.fn()} />)

    expect(screen.queryByTestId('reason-code-E-2-control')).toBeNull()
    expect(within(rowOf('Plate')).getAllByText('--').length).toBeGreaterThan(0)
  })

  it('takes a typed line code when the tenant has no reason list', () => {
    wizard.reasons = []
    const onSelect = vi.fn()
    render(<ReturnAddProductsExpansion order={order} onSelect={onSelect} />)

    fireEvent.click(within(rowOf('Mug')).getByRole('checkbox'))
    fireEvent.change(screen.getByTestId('reason-code-E-1-input'), {
      target: { value: 'R-17' },
    })

    expect(lastSelection(onSelect)[0].reason).toEqual({
      code: 'R-17',
      details: '',
    })
  })

  it('shows no empty row between the headers and the lines', () => {
    render(<ReturnAddProductsExpansion order={order} onSelect={vi.fn()} />)

    // One header row, then one row per order line.
    expect(screen.getAllByRole('row')).toHaveLength(1 + order.entries.length)
  })
})
