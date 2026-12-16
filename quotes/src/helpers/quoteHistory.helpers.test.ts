import { describe, expect, test } from 'vitest'
import type { QuoteHistoryEntry } from '@emporix/api-calls/next'
import {
  buildQuoteHistoryRows,
  toQuoteStatusHistoryRows,
} from './quoteHistory.helpers'

const quote = {
  id: 'Q1',
  customer: { firstName: 'Anna', lastName: 'Morales' },
  metadata: { createdAt: '2026-11-27T10:00:00.000Z' },
}

const statusEntry = (over: Partial<QuoteHistoryEntry> = {}) =>
  ({
    id: 'h1',
    op: 'REPLACE',
    path: '/status',
    newValue: { value: 'OPEN', comment: 'here is the quote' },
    userFirstName: 'Markus',
    userLastName: 'Wellner',
    userType: 'EMPLOYEE',
    modifiedAt: '2026-11-27T11:26:00.000Z',
    ...over,
  }) as QuoteHistoryEntry

const commentEntry = (over: Partial<QuoteHistoryEntry> = {}) =>
  ({
    id: 'c1',
    op: 'ADD',
    path: '/comment',
    newValue: { employeeComment: ' a question ' },
    userFirstName: 'Markus',
    userLastName: 'Wellner',
    userType: 'EMPLOYEE',
    modifiedAt: '2026-11-27T11:30:00.000Z',
    ...over,
  }) as QuoteHistoryEntry

describe('quote history rows', () => {
  test('ignores the entries of any other path', () => {
    const rows = toQuoteStatusHistoryRows([
      statusEntry(),
      statusEntry({ id: 'h2', path: '/items' }),
    ])
    expect(rows.map((row) => row.id)).toEqual(['h1'])
  })

  test('shows a comment added by a customer as a comment row', () => {
    const [row] = toQuoteStatusHistoryRows([
      commentEntry({
        userType: 'CUSTOMER',
        userFirstName: 'Anna',
        userLastName: 'Morales',
      }),
    ])
    expect(row).toEqual({
      id: 'c1',
      kind: 'comment',
      date: '2026-11-27T11:30:00.000Z',
      changedBy: 'Anna Morales (CUSTOMER)',
      comment: 'a question',
    })
  })

  test('shows a comment added by an employee as a comment row', () => {
    const [row] = toQuoteStatusHistoryRows([commentEntry()])
    expect(row).toMatchObject({
      kind: 'comment',
      changedBy: 'Markus Wellner (EMPLOYEE)',
      comment: 'a question',
    })
    expect(row.status).toBeUndefined()
    expect(row.reason).toBeUndefined()
    expect(row.reasonCode).toBeUndefined()
  })

  test('has no comment text for an empty or missing employeeComment', () => {
    const rows = toQuoteStatusHistoryRows([
      commentEntry({ id: 'a', newValue: { employeeComment: '  ' } }),
      commentEntry({ id: 'b', newValue: {} }),
    ])
    expect(rows).toHaveLength(2)
    expect(rows.every((row) => row.comment === undefined)).toBe(true)
  })

  test('sorts comment and status rows together, newest first', () => {
    const rows = buildQuoteHistoryRows(quote, [
      statusEntry({ id: 's1', modifiedAt: '2026-11-27T11:00:00.000Z' }),
      commentEntry({ id: 'c1', modifiedAt: '2026-11-27T12:00:00.000Z' }),
      statusEntry({ id: 's2', modifiedAt: '2026-11-27T13:00:00.000Z' }),
    ])
    expect(rows.map((row) => row.id)).toEqual(['s2', 'c1', 's1', 'created-Q1'])
  })

  test('shows the customer comment on the request row', () => {
    const [row] = buildQuoteHistoryRows(
      { ...quote, customerComment: ' please hurry ' },
      []
    )
    expect(row.comment).toBe('please hurry')
  })

  test('falls back to the additionalInfo userComment on the request row', () => {
    const withMixin = {
      ...quote,
      customerComment: '  ',
      mixins: { additionalInfo: { userComment: 'from the mixin' } },
    }
    expect(buildQuoteHistoryRows(withMixin, [])[0].comment).toBe(
      'from the mixin'
    )
  })

  test('prefers the customer comment over the mixin comment', () => {
    const both = {
      ...quote,
      customerComment: 'top level',
      mixins: { additionalInfo: { userComment: 'from the mixin' } },
    }
    expect(buildQuoteHistoryRows(both, [])[0].comment).toBe('top level')
  })

  test('has no comment on the request row without either comment', () => {
    expect(buildQuoteHistoryRows(quote, [])[0].comment).toBeUndefined()
  })

  test('names who changed it, with the user type', () => {
    const [row] = toQuoteStatusHistoryRows([statusEntry()])
    expect(row.changedBy).toBe('Markus Wellner (EMPLOYEE)')
    expect(row.status).toBe('OPEN')
    expect(row.comment).toBe('here is the quote')
  })

  test('carries the reason message of the new status', () => {
    const message = { en: 'Provided price too high' }
    const [row] = toQuoteStatusHistoryRows([
      statusEntry({
        newValue: {
          value: 'IN_PROGRESS',
          comment: 'Please give 10% discount',
          quoteReason: { code: 'PRICE', message },
        },
        userType: 'CUSTOMER',
      }),
    ])
    expect(row.reason).toEqual(message)
    expect(row.reasonCode).toBe('PRICE')
    expect(row.changedBy).toContain('(CUSTOMER)')
  })

  test('has no comment for a blank one', () => {
    const [row] = toQuoteStatusHistoryRows([
      statusEntry({ newValue: { value: 'OPEN', comment: '  ' } }),
    ])
    expect(row.comment).toBeUndefined()
  })

  test('lists the newest change first and the request last', () => {
    const rows = buildQuoteHistoryRows(quote, [
      statusEntry({ id: 'old', modifiedAt: '2026-11-27T11:00:00.000Z' }),
      statusEntry({ id: 'new', modifiedAt: '2026-11-27T12:00:00.000Z' }),
    ])
    expect(rows.map((row) => row.id)).toEqual(['new', 'old', 'created-Q1'])
    expect(rows[2]).toMatchObject({
      kind: 'created',
      changedBy: 'Anna Morales',
      date: '2026-11-27T10:00:00.000Z',
    })
  })

  test('shows the request alone for a quote without status changes', () => {
    expect(buildQuoteHistoryRows(quote, [])).toHaveLength(1)
  })
})
