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
import { useForm } from 'react-hook-form'
import { MemoryRouter } from 'react-router'

import i18n from '../../translations/i18n'
import ReturnEditDetails from './ReturnEditDetails'
import ReturnEditDetailsExpansion from './ReturnEditDetailsExpansion'
import { EmployeeDomains } from '../../configs/accessControls'
import {
  ReturnStatus,
  type ReturnDetails,
  type ReturnReason,
} from '../../models/Returns.model'

const permissions = vi.hoisted(() => ({ granted: [] as string[] }))

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: (domain: string) => permissions.granted.includes(domain),
  }),
}))

const reasons: ReturnReason[] = [
  { code: 'DAMAGED', name: { en: 'Damaged item' } },
  { code: 'WRONG_ITEM', name: { en: 'Wrong item' } },
]

const returnWith = (overrides: Partial<ReturnDetails> = {}): ReturnDetails => ({
  id: 'R-1',
  reason: { code: 'DAMAGED', details: 'Box torn' },
  approvalStatus: ReturnStatus.PENDING,
  siteCode: 'DE',
  requestor: {
    customerId: 'C-1',
    firstName: 'Ann',
    lastName: 'Lee',
    email: 'ann@example.com',
  },
  submitter: {
    userType: 'EMPLOYEE',
    firstName: 'Sam',
    lastName: 'Clerk',
    email: 'sam@example.com',
  },
  received: false,
  metadata: { createdAt: '2026-12-01T10:00:00.000Z' },
  orders: [],
  expiryDate: '2026-12-31T10:00:00.000Z',
  mixins: {},
  ...overrides,
})

/** The details form as the return page drives it: Save submits the form values. */
const Details = ({
  details,
  list = reasons,
  onSave,
}: {
  readonly details: ReturnDetails
  readonly list?: ReturnReason[]
  readonly onSave: (data: ReturnDetails) => void
}) => {
  const {
    control,
    formState: { errors },
    handleSubmit,
  } = useForm<ReturnDetails>({ defaultValues: details })
  return (
    <MemoryRouter>
      <ReturnEditDetails
        returnDetails={details}
        reasons={list}
        control={control}
        errors={errors}
      />
      <button type="button" onClick={handleSubmit(onSave)}>
        save
      </button>
    </MemoryRouter>
  )
}

const save = () => fireEvent.click(screen.getByRole('button', { name: 'save' }))

beforeEach(async () => {
  await i18n.changeLanguage('en')
  permissions.granted = [EmployeeDomains.RETURNS_MANAGER]
})

afterEach(() => {
  cleanup()
})

describe('ReturnEditDetails', () => {
  it('lets a manager change the reason code from the reason list', async () => {
    const onSave = vi.fn()
    render(<Details details={returnWith()} onSave={onSave} />)

    expect(screen.getByTestId('code-input-control').textContent).toContain(
      'DAMAGED - Damaged item'
    )
    fireEvent.click(screen.getByTestId('code-input-control'))
    // CL Dropdown selects an option on mouse down.
    fireEvent.mouseDown(
      within(screen.getByTestId('code-input-panel')).getByText(
        'WRONG_ITEM - Wrong item'
      )
    )
    save()

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0].reason).toEqual({
      code: 'WRONG_ITEM',
      details: 'Box torn',
    })
  })

  it('shows the reason code disabled to a user who cannot manage returns', () => {
    permissions.granted = []
    render(<Details details={returnWith()} onSave={vi.fn()} />)

    fireEvent.click(screen.getByTestId('code-input-control'))

    expect(screen.queryByTestId('code-input-panel')).toBeNull()
  })

  it('keeps a reason code that is not on the list', async () => {
    const onSave = vi.fn()
    render(
      <Details
        details={returnWith({ reason: { code: 'legacy-01', details: '' } })}
        onSave={onSave}
      />
    )

    expect(screen.getByTestId('code-input-control').textContent).toContain(
      'legacy-01'
    )
    save()

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0].reason.code).toBe('legacy-01')
  })

  it('keeps the reason code a text field without a reason list', async () => {
    const onSave = vi.fn()
    render(<Details details={returnWith()} list={[]} onSave={onSave} />)

    const code = screen.getByLabelText('Reason code') as HTMLInputElement
    expect(code.value).toBe('DAMAGED')
    fireEvent.change(code, { target: { value: 'R-17' } })
    save()

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0].reason.code).toBe('R-17')
  })

  it('offers View order with a redirect icon for each order', () => {
    permissions.granted = [
      EmployeeDomains.RETURNS_MANAGER,
      EmployeeDomains.ORDERS_VIEWER,
    ]
    render(
      <Details
        details={returnWith({ orders: [{ id: 'O-1', items: [] }] })}
        onSave={vi.fn()}
      />
    )

    const button = screen.getByRole('button', { name: 'View order' })
    expect(screen.getByTestId('view-order-O-1')).toBe(button)
    expect((button as HTMLButtonElement).disabled).toBe(false)
    expect(within(button).getByTestId('view-order-icon')).toBeTruthy()
  })

  it("shows the customer's email in a read-only field that can be copied", () => {
    render(<Details details={returnWith()} onSave={vi.fn()} />)

    const email = screen.getByLabelText('Customer email') as HTMLInputElement
    expect(email.value).toBe('ann@example.com')
    expect(email.readOnly).toBe(true)
    expect(email.disabled).toBe(false)
  })

  it('leaves the customer email empty when the return has none', () => {
    render(
      <Details
        details={returnWith({
          requestor: {
            customerId: 'C-1',
            firstName: 'Ann',
            lastName: 'Lee',
            email: '',
          },
        })}
        onSave={vi.fn()}
      />
    )

    expect(
      (screen.getByLabelText('Customer email') as HTMLInputElement).value
    ).toBe('')
  })
})

describe('ReturnEditDetailsExpansion', () => {
  it('names the line reasons from the reason list and shows other codes as stored', () => {
    render(
      <ReturnEditDetailsExpansion
        reasons={reasons}
        returnOrder={{
          id: 'O-1',
          items: [
            {
              id: 'E-1',
              name: 'Mug',
              quantity: 1,
              reason: { code: 'DAMAGED', details: '' },
              total: { value: 5, currency: 'EUR' },
              unitPrice: { value: 5, currency: 'EUR' },
            },
            {
              id: 'E-2',
              name: 'Plate',
              quantity: 1,
              reason: { code: 'legacy-01', details: '' },
              total: { value: 3, currency: 'EUR' },
              unitPrice: { value: 3, currency: 'EUR' },
            },
          ],
        }}
      />
    )

    expect(screen.getByText('DAMAGED - Damaged item')).toBeTruthy()
    expect(screen.getByText('legacy-01')).toBeTruthy()
  })

  it('shows the stored line code as it is without a reason list', () => {
    render(
      <ReturnEditDetailsExpansion
        reasons={[]}
        returnOrder={{
          id: 'O-1',
          items: [
            {
              id: 'E-1',
              name: 'Mug',
              quantity: 1,
              reason: { code: 'DAMAGED', details: 'Lid broken' },
              total: { value: 5, currency: 'EUR' },
              unitPrice: { value: 5, currency: 'EUR' },
            },
          ],
        }}
      />
    )

    expect(screen.getByText('Reason code')).toBeTruthy()
    expect(screen.getByText('DAMAGED')).toBeTruthy()
    expect(screen.getByText('Lid broken')).toBeTruthy()
    // One header row, then the line: no empty filter row in between.
    expect(screen.getAllByRole('row')).toHaveLength(2)
  })
})
