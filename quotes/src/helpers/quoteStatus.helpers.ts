import { QuoteStatus, Status } from '../models/Quotes.model'

const COMPLETED_STATUSES: readonly QuoteStatus[] = [
  QuoteStatus.ACCEPTED,
  QuoteStatus.DECLINED,
  QuoteStatus.DECLINED_BY_MERCHANT,
  QuoteStatus.EXPIRED,
]

/** A completed quote is read-only in every tab. */
export const isQuoteCompleted = (status: QuoteStatus | undefined): boolean =>
  status !== undefined && COMPLETED_STATUSES.includes(status)

/**
 * COP-7125: the editor locks every editing control for a completed quote and
 * for an open one (the way to change an open quote is "Start negotiation").
 * Unlike `isQuoteCompleted` it does not drive the look of the status box.
 */
export const isQuoteReadOnly = (status: QuoteStatus | undefined): boolean =>
  isQuoteCompleted(status) || status === QuoteStatus.OPEN

/**
 * Whether the status box shows above the quote's tabs: always for a completed
 * quote (MD showed it on the General tab only), and for an open quote when its
 * status carries a reason or a message (COP-7116 QA).
 */
export const hasQuoteStatusDetails = (status: Status | undefined): boolean =>
  !!status &&
  (isQuoteCompleted(status.value) ||
    !!status.comment?.trim() ||
    !!status.quoteReason?.code)

/** A reason code for people: `PROVIDED_PRICE_TO_HIGH` reads `PROVIDED PRICE TO HIGH`. */
export const formatQuoteReasonCode = (code: string | undefined): string =>
  code?.replace(/_/g, ' ') ?? ''

/** The merchant still has to approve or decline the quote. */
export const isQuoteAwaitingDecision = (
  status: QuoteStatus | undefined
): boolean =>
  status === QuoteStatus.AWAITING || status === QuoteStatus.IN_PROGRESS

/** Approve and decline row actions of the quotes list. */
export const canChangeQuoteStatus = (
  status: QuoteStatus | undefined,
  canManage: boolean
): boolean => canManage && isQuoteAwaitingDecision(status)

/** COP-7125: only a pending (`IN_PROGRESS`) quote can be sent as it is. */
export const canSendQuoteToCustomer = (
  status: QuoteStatus | undefined,
  canManage: boolean
): boolean => canManage && status === QuoteStatus.IN_PROGRESS

export type QuoteApprovalActions = 'create' | 'decide' | 'negotiate'

/**
 * Buttons of the Approval tab: `create` sends a quote that is still being
 * created, `decide` offers decline and approve, `negotiate` starts a
 * negotiation round on an open quote (COP-7125).
 */
export const getQuoteApprovalActions = (
  status: QuoteStatus | undefined
): QuoteApprovalActions | undefined => {
  if (status === QuoteStatus.CREATING) return 'create'
  if (isQuoteAwaitingDecision(status)) return 'decide'
  if (status === QuoteStatus.OPEN) return 'negotiate'
  return undefined
}
