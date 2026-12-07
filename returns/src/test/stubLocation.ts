import { vi } from 'vitest'

/**
 * Replaces `window.location` for one test so full navigations
 * (`window.location.assign`), which jsdom cannot perform, can be asserted.
 * Call `restore` in a `finally`.
 */
export const stubLocation = ({
  pathname = '/apps/management/returns',
  search = '',
  hash = '',
} = {}) => {
  const original = window.location
  const assign = vi.fn()
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...original, pathname, search, hash, assign },
  })
  return {
    assign,
    restore: () =>
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: original,
      }),
  }
}
