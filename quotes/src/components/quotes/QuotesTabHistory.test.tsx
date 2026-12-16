/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../translations/i18n'
import { DashboardProvider } from '../../context/Dashboard.context'
import type { AppState } from '../../models/AppState.model'
import { DEFAULT_APP_CURRENCY } from '../../constants/currency'
import type { Quote } from '../../models/Quotes.model'
import QuotesTabHistory from './QuotesTabHistory'

const quotesApi = vi.hoisted(() => ({ getQuoteHistory: vi.fn() }))
vi.mock('../../hooks/api/quotes', () => ({ useQuotesApi: () => quotesApi }))
vi.mock('../../context/ConfigurationProvider', () => ({
  useConfiguration: () => ({ languages: [] }),
}))

const appState: AppState = {
  tenant: 'tenant-a',
  language: 'en',
  token: 'token',
  contentLanguage: 'en',
  currency: DEFAULT_APP_CURRENCY,
  onError: () => {
    // NOOP
  },
}

const quote = {
  id: 'Q1',
  status: { value: 'IN_PROGRESS' },
  customer: { firstName: 'Anna', lastName: 'Morales' },
  metadata: { createdAt: '2026-11-27T10:00:00.000Z' },
} as unknown as Quote

const history = [
  {
    id: 'h1',
    path: '/status',
    newValue: { value: 'OPEN', comment: 'here is the quote' },
    userFirstName: 'Markus',
    userLastName: 'Wellner',
    userType: 'EMPLOYEE',
    modifiedAt: '2026-11-27T11:26:00.000Z',
  },
  {
    id: 'h2',
    path: '/status',
    newValue: {
      value: 'IN_PROGRESS',
      comment: 'Please give as agreed 10% discount!',
      quoteReason: {
        code: 'PROVIDED_PRICE_TO_HIGH',
        message: { en: 'Provided price too high' },
      },
    },
    userFirstName: 'Anna',
    userLastName: 'Morales',
    userType: 'CUSTOMER',
    modifiedAt: '2026-11-27T11:28:00.000Z',
  },
]

const renderTab = () =>
  render(
    <DashboardProvider appState={appState}>
      <QuotesTabHistory quote={quote} />
    </DashboardProvider>
  )

describe('QuotesTabHistory', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    quotesApi.getQuoteHistory.mockReset()
  })
  afterEach(cleanup)

  it('lists the request and the status changes with who and the comment', async () => {
    quotesApi.getQuoteHistory.mockResolvedValue(history)
    renderTab()

    await waitFor(() =>
      expect(screen.getByText('Initial Quote Request')).toBeTruthy()
    )
    expect(quotesApi.getQuoteHistory).toHaveBeenCalledWith('Q1')
    expect(screen.getByText('Status Changed to Pending')).toBeTruthy()
    expect(screen.getByText('Status Changed to Open')).toBeTruthy()
    expect(screen.getByText('Anna Morales (CUSTOMER)')).toBeTruthy()
    expect(screen.getByText('Markus Wellner (EMPLOYEE)')).toBeTruthy()
    expect(screen.getByText('here is the quote')).toBeTruthy()
  })

  it('shows only the comment, without the reason, in the Comment column', async () => {
    quotesApi.getQuoteHistory.mockResolvedValue(history)
    renderTab()

    expect(
      await screen.findByText('Please give as agreed 10% discount!')
    ).toBeTruthy()
    expect(screen.queryByText(/Provided price too high/)).toBeNull()
  })

  it('shows a dash in the Comment column and the code in Reason for a reason without a comment', async () => {
    quotesApi.getQuoteHistory.mockResolvedValue([
      {
        id: 'r1',
        path: '/status',
        newValue: {
          value: 'DECLINED',
          quoteReason: {
            code: 'PROVIDED_PRICE_TO_HIGH',
            message: { en: 'Provided price too high' },
          },
        },
        userFirstName: 'Anna',
        userLastName: 'Morales',
        userType: 'CUSTOMER',
        modifiedAt: '2026-11-27T11:40:00.000Z',
      },
    ])
    renderTab()

    expect(await screen.findByText('PROVIDED PRICE TO HIGH')).toBeTruthy()
    expect(screen.queryByText(/Provided price too high/)).toBeNull()
    const row = screen.getByText('PROVIDED PRICE TO HIGH').closest('tr')!
    const cells = Array.from(row.querySelectorAll('td'))
    expect(cells[cells.length - 1].textContent).toBe('-')
  })

  it('falls back to the reason message in Reason when there is no reason code', async () => {
    quotesApi.getQuoteHistory.mockResolvedValue([
      {
        id: 'r2',
        path: '/status',
        newValue: {
          value: 'DECLINED',
          quoteReason: { message: { en: 'Too expensive' } },
        },
        userFirstName: 'Anna',
        userLastName: 'Morales',
        userType: 'CUSTOMER',
        modifiedAt: '2026-11-27T11:41:00.000Z',
      },
    ])
    renderTab()

    const message = await screen.findByText('Too expensive')
    const cells = Array.from(message.closest('tr')!.querySelectorAll('td'))
    expect(cells[cells.length - 2].textContent).toBe('Too expensive')
    expect(cells[cells.length - 1].textContent).toBe('-')
  })

  it('shows a dash in Reason when the reason has no code and no message in the content language', async () => {
    quotesApi.getQuoteHistory.mockResolvedValue([
      {
        id: 'r3',
        path: '/status',
        newValue: {
          value: 'DECLINED',
          comment: 'only a german reason',
          quoteReason: { message: { de: 'Zu teuer' } },
        },
        userFirstName: 'Anna',
        userLastName: 'Morales',
        userType: 'CUSTOMER',
        modifiedAt: '2026-11-27T11:42:00.000Z',
      },
    ])
    renderTab()

    const comment = await screen.findByText('only a german reason')
    const cells = Array.from(comment.closest('tr')!.querySelectorAll('td'))
    expect(cells[cells.length - 2].textContent).toBe('-')
    expect(screen.queryByText('--')).toBeNull()
    expect(screen.queryByText('Zu teuer')).toBeNull()
  })

  it('shows the reason code of a status change in its own column', async () => {
    quotesApi.getQuoteHistory.mockResolvedValue(history)
    renderTab()

    expect(await screen.findByText('Reason')).toBeTruthy()
    expect(screen.getByText('PROVIDED PRICE TO HIGH')).toBeTruthy()
  })

  it('shows a comment row with its event label and comment text', async () => {
    quotesApi.getQuoteHistory.mockResolvedValue([
      {
        id: 'c1',
        path: '/comment',
        newValue: { employeeComment: 'Is a bulk discount possible?' },
        userFirstName: 'Anna',
        userLastName: 'Morales',
        userType: 'CUSTOMER',
        modifiedAt: '2026-11-27T11:30:00.000Z',
      },
    ])
    renderTab()

    expect(await screen.findByText('Comment added')).toBeTruthy()
    expect(screen.getByText('Is a bulk discount possible?')).toBeTruthy()
    expect(screen.getByText('Anna Morales (CUSTOMER)')).toBeTruthy()
  })

  it('shows the customer comment on the request row', async () => {
    quotesApi.getQuoteHistory.mockResolvedValue([])
    render(
      <DashboardProvider appState={appState}>
        <QuotesTabHistory
          quote={{ ...quote, customerComment: 'Please hurry' }}
        />
      </DashboardProvider>
    )

    expect(await screen.findByText('Please hurry')).toBeTruthy()
  })

  it('shows the request alone while there is no status change', async () => {
    quotesApi.getQuoteHistory.mockResolvedValue([])
    renderTab()

    expect(await screen.findByText('Initial Quote Request')).toBeTruthy()
    expect(screen.queryByText(/Status Changed to/)).toBeNull()
  })

  it('says so when the history cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    quotesApi.getQuoteHistory.mockRejectedValue(new Error('boom'))
    renderTab()

    expect(await screen.findByTestId('quote-history-error')).toBeTruthy()
  })
})
