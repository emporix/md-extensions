import { describe, expect, it } from 'vitest'
import {
  CUSTOMER_TYPE_CLAUSE,
  belongsToSite,
  siteCustomerClause,
} from './quoteCustomerSite.helpers'

describe('quoteCustomerSite.helpers', () => {
  it('asks for customers owned by the site or with no owning site', () => {
    expect(siteCustomerClause('dealer_a')).toBe(
      'siteCode:("dealer_a" OR missing)'
    )
  })

  it('quotes a site code that holds a quote or a backslash', () => {
    expect(siteCustomerClause('a"b\\c')).toBe(
      'siteCode:("a\\"b\\\\c" OR missing)'
    )
  })

  it('keeps the customer type clause of the legacy customer list', () => {
    expect(CUSTOMER_TYPE_CLAUSE).toBe('type:("CUSTOMER" OR missing)')
  })

  it('lets a customer of the site or with no owning site stay on the quote', () => {
    expect(belongsToSite('main', 'main')).toBe(true)
    expect(belongsToSite(undefined, 'main')).toBe(true)
    expect(belongsToSite(null, 'main')).toBe(true)
    expect(belongsToSite('', 'main')).toBe(true)
  })

  it('rejects a customer owned by another site', () => {
    expect(belongsToSite('dealer_a', 'main')).toBe(false)
    expect(belongsToSite('dealer_a', undefined)).toBe(false)
  })
})
