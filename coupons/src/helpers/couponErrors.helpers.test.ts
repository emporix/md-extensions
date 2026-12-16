import { describe, expect, it } from 'vitest'
import { EmporixValidationError } from '@emporix/api-calls/next'
import {
  getCouponErrorMessage,
  getCouponFieldErrorText,
  getCouponSaveErrors,
  getCouponTabForField,
  getFirstInvalidCouponTab,
} from './couponErrors.helpers'

const axiosError = (status: number, data: unknown) => ({
  response: { status, data },
})

/** What a client created with `mapErrors: true` rejects a validation answer with. */
const validationError = (details?: { field: string; message: string }[]) => {
  const data = { type: 'validation_violation', message: 'Invalid', details }
  return new EmporixValidationError(
    {
      isAxiosError: true,
      message: 'Request failed',
      ...axiosError(400, data),
    } as never,
    data
  )
}

describe('getCouponSaveErrors', () => {
  it('maps an EmporixValidationError to form fields', () => {
    const error = validationError([
      { field: 'name', message: 'must not be blank' },
      { field: 'discountAbsolute.amount', message: 'must be >= 0' },
    ])
    expect(getCouponSaveErrors(error)).toEqual({
      fieldErrors: [
        { name: 'name', message: 'must not be blank' },
        { name: 'discountAbsolute.amount', message: 'must be >= 0' },
      ],
      unmapped: [],
    })
  })

  it('maps 400 details of other validation types', () => {
    const error = axiosError(400, {
      type: 'validation_failure',
      details: [
        { field: 'restrictions.segments[0]', message: 'unknown segment' },
        { field: 'restrictions.minOrderValue', message: 'invalid' },
      ],
    })
    expect(getCouponSaveErrors(error).fieldErrors).toEqual([
      { name: 'appliesTo', message: 'unknown segment' },
      { name: 'minOrderValue.amount', message: 'invalid' },
    ])
  })

  it('sends unknown fields and duplicates to the toast', () => {
    const error = validationError([
      { field: 'issuedTo', message: 'unknown customer' },
      { field: 'restrictions.validFor[1]', message: 'first' },
      { field: 'restrictions.validFor[2]', message: 'second' },
    ])
    expect(getCouponSaveErrors(error)).toEqual({
      fieldErrors: [{ name: 'appliesTo', message: 'first' }],
      unmapped: [
        'issuedTo: unknown customer',
        'restrictions.validFor[2]: second',
      ],
    })
  })

  it('maps redemption limits to their fields on the rules tab', () => {
    const error = axiosError(400, {
      details: [
        { field: 'maxRedemptions', message: 'too low' },
        { field: 'maxRedemptionsPerCustomer', message: 'not for anonymous' },
      ],
    })
    const { fieldErrors } = getCouponSaveErrors(error)
    expect(fieldErrors).toEqual([
      { name: 'maxRedemptions', message: 'too low' },
      { name: 'maxRedemptionsPerCustomer', message: 'not for anonymous' },
    ])
    expect(getFirstInvalidCouponTab(fieldErrors.map((e) => e.name))).toBe(
      'rules'
    )
  })

  it('maps currencies to their amount fields and other fields to the toast', () => {
    const error = validationError([
      { field: 'discountAbsolute.currency', message: 'unsupported' },
      { field: 'restrictions.minOrderValue.currency', message: 'unsupported' },
      { field: 'discountType', message: 'invalid' },
      { field: 'name', message: '' },
    ])
    expect(getCouponSaveErrors(error)).toEqual({
      fieldErrors: [
        { name: 'discountAbsolute.amount', message: 'unsupported' },
        { name: 'minOrderValue.amount', message: 'unsupported' },
      ],
      unmapped: ['discountType: invalid', 'name: '],
    })
  })

  it('handles errors without validation details', () => {
    expect(getCouponSaveErrors(new Error('offline'))).toEqual({
      fieldErrors: [],
      unmapped: [],
    })
    expect(getCouponSaveErrors(validationError(undefined))).toEqual({
      fieldErrors: [],
      unmapped: [],
    })
    expect(getCouponSaveErrors(axiosError(409, { details: [] }))).toEqual({
      fieldErrors: [],
      unmapped: [],
    })
  })
})

describe('getCouponErrorMessage', () => {
  it('reads the API message or a string rejection', () => {
    expect(getCouponErrorMessage(axiosError(500, { message: 'boom' }))).toBe(
      'boom'
    )
    expect(getCouponErrorMessage('No tenant provided')).toBe(
      'No tenant provided'
    )
    expect(getCouponErrorMessage(new Error('offline'))).toBeUndefined()
  })
})

describe('getCouponTabForField', () => {
  it('returns the tab of a field', () => {
    expect(getCouponTabForField('code')).toBe('general')
    expect(getCouponTabForField('discountAbsolute.amount')).toBe('types')
    expect(getCouponTabForField('appliesTo')).toBe('rules')
  })
})

describe('getFirstInvalidCouponTab', () => {
  it('returns the first tab in tab order', () => {
    expect(getFirstInvalidCouponTab(['appliesTo', 'discountPercentage'])).toBe(
      'types'
    )
    expect(getFirstInvalidCouponTab(['validUntil', 'name'])).toBe('general')
    expect(getFirstInvalidCouponTab([])).toBeUndefined()
  })
})

describe('getCouponFieldErrorText', () => {
  const t = (key: string) => `t(${key})`

  it('translates client rules and keeps server messages', () => {
    expect(
      getCouponFieldErrorText({ type: 'validate', message: 'a.key' }, t)
    ).toBe('t(a.key)')
    expect(
      getCouponFieldErrorText({ type: 'server', message: 'From API' }, t)
    ).toBe('From API')
    expect(getCouponFieldErrorText(undefined, t)).toBeUndefined()
  })
})
