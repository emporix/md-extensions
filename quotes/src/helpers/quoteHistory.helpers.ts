import type { QuoteHistoryEntry } from '@emporix/api-calls/next'
import type Localized from '../models/Localized.model'
import { Quote, QuoteStatus, Status } from '../models/Quotes.model'

/** `created` is the quote request itself, which the history endpoint omits. */
export type QuoteHistoryRow = {
  readonly id: string
  readonly kind: 'created' | 'status' | 'comment'
  readonly date?: string
  readonly changedBy: string
  readonly status?: QuoteStatus
  readonly comment?: string
  readonly reasonCode?: string
  readonly reason?: Localized
}

const STATUS_PATH = '/status'
const COMMENT_PATH = '/comment'

const userName = (first?: string, last?: string) =>
  [first, last].filter(Boolean).join(' ')

const changedByOf = (entry: QuoteHistoryEntry) => {
  const name = userName(entry.userFirstName, entry.userLastName)
  return entry.userType ? `${name} (${entry.userType})`.trim() : name
}

/** The status changes and added comments of the history, newest first, as the storefront lists them. */
export const toQuoteStatusHistoryRows = (
  entries: readonly QuoteHistoryEntry[]
): QuoteHistoryRow[] =>
  entries
    .filter(
      (entry) =>
        (entry.path === STATUS_PATH || entry.path === COMMENT_PATH) &&
        !!entry.newValue
    )
    .map((entry, index): QuoteHistoryRow => {
      if (entry.path === COMMENT_PATH) {
        const { employeeComment } = entry.newValue as {
          employeeComment?: string
        }
        return {
          id: entry.id ?? `comment-${index}`,
          kind: 'comment',
          date: entry.modifiedAt,
          changedBy: changedByOf(entry),
          comment: employeeComment?.trim() || undefined,
        }
      }
      const status = entry.newValue as Status
      return {
        id: entry.id ?? `status-${index}`,
        kind: 'status',
        date: entry.modifiedAt,
        changedBy: changedByOf(entry),
        status: status.value,
        comment: status.comment?.trim() || undefined,
        reasonCode: status.quoteReason?.code,
        reason: status.quoteReason?.message,
      }
    })
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))

type HistoryQuote = Pick<
  Quote,
  'id' | 'customer' | 'metadata' | 'customerComment' | 'mixins'
>

/** The first row of the history: who requested the quote, when, and the comment. */
export const toQuoteCreatedRow = (quote: HistoryQuote): QuoteHistoryRow => ({
  id: `created-${quote.id}`,
  kind: 'created',
  date: quote.metadata?.createdAt,
  changedBy: userName(quote.customer?.firstName, quote.customer?.lastName),
  comment:
    quote.customerComment?.trim() ||
    // The storefront's fallback for quotes created with the comment in a mixin.
    String(quote.mixins?.additionalInfo?.userComment ?? '').trim() ||
    undefined,
})

/** Status rows newest first, the request at the bottom. */
export const buildQuoteHistoryRows = (
  quote: HistoryQuote,
  entries: readonly QuoteHistoryEntry[]
): QuoteHistoryRow[] => [
  ...toQuoteStatusHistoryRows(entries),
  toQuoteCreatedRow(quote),
]
