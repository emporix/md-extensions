/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest'
import { isHostBackTo, isRemoteBackTo } from './backTo'

describe('isHostBackTo', () => {
  it('treats a path of this origin with a hash route as another module', () => {
    expect(isHostBackTo('/apps/management/returns#/add')).toBe(true)
    expect(isHostBackTo('/apps/management/returns#/add?customerId=C-1')).toBe(
      true
    )
  })

  it('treats a route of this remote as a route of this remote', () => {
    expect(isHostBackTo('/')).toBe(false)
    expect(isHostBackTo('/c1?tab=addresses')).toBe(false)
  })

  it('never treats another site as a way back', () => {
    expect(isHostBackTo('https://example.com/#/x')).toBe(false)
    expect(isHostBackTo('//example.com/#/x')).toBe(false)
    expect(isHostBackTo('javascript:alert(1)#x')).toBe(false)
    // Browsers read `\` as `/` and drop tabs and newlines in URLs.
    expect(isHostBackTo('/\\evil.example#/x')).toBe(false)
    expect(isHostBackTo('/\t/evil.example#/x')).toBe(false)
    expect(isHostBackTo('/\n/evil.example#x')).toBe(false)
  })

  it('keeps routes of this remote, and nothing else, inside it', () => {
    expect(isRemoteBackTo('/c2')).toBe(true)
    expect(isRemoteBackTo('/apps/management/returns#/add')).toBe(false)
    expect(isRemoteBackTo('https://example.com/x')).toBe(false)
    expect(isRemoteBackTo('//example.com/x')).toBe(false)
  })
})
