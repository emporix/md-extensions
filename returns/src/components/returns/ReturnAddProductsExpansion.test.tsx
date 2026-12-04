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
  selectedEntriesMap: new Map<string, ReturnEntry[]>(),
}))

vi.mock('../../contexts/ReturnForm.provider', () => ({
  useReturnForm: () => ({
    selectedEntriesMap: wizard.selectedEntriesMap,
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
  wizard.selectedEntriesMap = new Map()
})

/** The review step: the chosen lines of O-1, as the products step left them. */
const reviewOf = (reason: { code: string; details: string }) => {
  const [mug] = order.entries
  wizard.selectedEntriesMap = new Map([
    ['O-1', [{ ...mug, quantity: 1, reason } as unknown as ReturnEntry]],
  ])
  render(
    <ReturnAddProductsExpansion
      order={{ ...order, entries: [mug] }}
      onSelect={vi.fn()}
      readonly
    />
  )
}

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

  it("names a selected line's reason code control for screen readers", () => {
    render(<ReturnAddProductsExpansion order={order} onSelect={vi.fn()} />)
    fireEvent.click(within(rowOf('Mug')).getByRole('checkbox'))

    expect(
      within(rowOf('Mug')).getByRole('combobox', { name: 'Reason code' })
    ).toBeTruthy()
  })

  it('names the typed line code field for screen readers without a reason list', () => {
    wizard.reasons = []
    render(<ReturnAddProductsExpansion order={order} onSelect={vi.fn()} />)
    fireEvent.click(within(rowOf('Mug')).getByRole('checkbox'))

    expect(
      within(rowOf('Mug')).getByRole('textbox', { name: 'Reason code' })
    ).toBeTruthy()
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

  it('shows the chosen line reason code and details on the review step', () => {
    reviewOf({ code: 'DAMAGED', details: 'Lid broken' })

    const row = rowOf('Mug')
    expect(within(row).getByText('DAMAGED - Damaged item')).toBeTruthy()
    expect(within(row).getByText('Lid broken')).toBeTruthy()
    expect(screen.getByText('Reason code')).toBeTruthy()
    expect(screen.getByText('Reason details')).toBeTruthy()
    // Read-only: no dropdown or input to change them.
    expect(screen.queryByTestId('reason-code-E-1-control')).toBeNull()
    expect(within(row).queryByRole('textbox')).toBeNull()
  })

  it('shows the latest line reason on the review step after it changes', () => {
    const [mug] = order.entries
    const lineWith = (code: string, details: string) =>
      new Map([
        [
          'O-1',
          [
            {
              ...mug,
              quantity: 1,
              reason: { code, details },
            } as unknown as ReturnEntry,
          ],
        ],
      ])
    const onSelect = vi.fn()
    wizard.selectedEntriesMap = lineWith('DAMAGED', 'Lid broken')
    // A new element each time, as a context change re-renders the real step.
    const review = () => (
      <ReturnAddProductsExpansion
        order={{ ...order, entries: [mug] }}
        onSelect={onSelect}
        readonly
      />
    )
    const { rerender } = render(review())

    // The operator goes back to the products step and picks another reason.
    wizard.selectedEntriesMap = lineWith('WRONG_ITEM', 'Wrong colour')
    rerender(review())

    const row = rowOf('Mug')
    expect(within(row).getByText('WRONG_ITEM - Wrong item')).toBeTruthy()
    expect(within(row).getByText('Wrong colour')).toBeTruthy()
    // Review never writes the lines back.
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('shows a typed line code as it is on the review step without a reason list', () => {
    wizard.reasons = []
    reviewOf({ code: 'R-17', details: '' })

    expect(within(rowOf('Mug')).getByText('R-17')).toBeTruthy()
  })

  it('shows no empty row between the headers and the lines', () => {
    render(<ReturnAddProductsExpansion order={order} onSelect={vi.fn()} />)

    // One header row, then one row per order line.
    expect(screen.getAllByRole('row')).toHaveLength(1 + order.entries.length)
  })
})
