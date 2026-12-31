import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '../test-utils/hookHarness'
import { SEARCH_URL_DELAY_MS, useSearchInput } from './useSearchInput'

/**
 * Quick search (Scenarios 1–2): the search field must keep every typed
 * character, even though the router commits URL changes late (transitions).
 */

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  const { hooks } = await import('../test-utils/hookHarness')
  return {
    ...actual,
    ...hooks,
    default: { ...actual, ...hooks },
  }
})

type Props = {
  readonly search: string
  readonly onSearchChange: (value: string) => void
}

const render = (props: Props) =>
  renderHook(
    ({ search, onSearchChange }: Props) =>
      useSearchInput(search, onSearchChange),
    props
  )

describe('useSearchInput', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps typed text while the URL still shows an older value', () => {
    const onSearchChange = vi.fn()
    const { result, rerender } = render({ search: '', onSearchChange })

    result.current.onTextChange('P')
    rerender()
    result.current.onTextChange('Pro')
    rerender()
    expect(result.current.text).toBe('Pro')
    expect(onSearchChange).not.toHaveBeenCalled()

    vi.advanceTimersByTime(SEARCH_URL_DELAY_MS)
    expect(onSearchChange).toHaveBeenCalledTimes(1)
    expect(onSearchChange).toHaveBeenLastCalledWith('Pro')

    // The user keeps typing before the router commits q=Pro.
    result.current.onTextChange('Promo')
    rerender()
    rerender({ search: 'Pro', onSearchChange })
    expect(result.current.text).toBe('Promo')

    vi.advanceTimersByTime(SEARCH_URL_DELAY_MS)
    expect(onSearchChange).toHaveBeenLastCalledWith('Promo')
    rerender({ search: 'Promo', onSearchChange })
    expect(result.current.text).toBe('Promo')
  })

  it('takes a URL change made elsewhere, such as Clear search', () => {
    const onSearchChange = vi.fn()
    const { result, rerender } = render({ search: 'slack', onSearchChange })
    expect(result.current.text).toBe('slack')

    rerender({ search: '', onSearchChange })

    expect(result.current.text).toBe('')
    expect(onSearchChange).not.toHaveBeenCalled()
  })

  it('lets a clear made elsewhere win over a write still waiting', () => {
    const onSearchChange = vi.fn()
    const { result, rerender } = render({ search: '', onSearchChange })

    result.current.onTextChange('zzz')
    rerender()
    vi.advanceTimersByTime(SEARCH_URL_DELAY_MS)
    rerender({ search: 'zzz', onSearchChange })

    // One more key, then Clear search and filters before the pause ends.
    result.current.onTextChange('zzzx')
    rerender()
    rerender({ search: '', onSearchChange })
    expect(result.current.text).toBe('')

    vi.advanceTimersByTime(SEARCH_URL_DELAY_MS)
    expect(onSearchChange).toHaveBeenCalledTimes(1)
    expect(result.current.text).toBe('')
  })

  it('keeps the newer text when an older write of its own commits late', () => {
    const onSearchChange = vi.fn()
    const { result, rerender } = render({ search: '', onSearchChange })

    result.current.onTextChange('a')
    rerender()
    vi.advanceTimersByTime(SEARCH_URL_DELAY_MS)
    result.current.onTextChange('ab')
    rerender()
    vi.advanceTimersByTime(SEARCH_URL_DELAY_MS)
    expect(onSearchChange).toHaveBeenLastCalledWith('ab')

    rerender({ search: 'a', onSearchChange })
    expect(result.current.text).toBe('ab')
    rerender({ search: 'ab', onSearchChange })
    expect(result.current.text).toBe('ab')
  })

  it('writes through the latest callback, so other URL changes are kept', () => {
    const first = vi.fn()
    const latest = vi.fn()
    const { result, rerender } = render({ search: '', onSearchChange: first })

    result.current.onTextChange('teams')
    rerender({ search: '', onSearchChange: latest })
    vi.advanceTimersByTime(SEARCH_URL_DELAY_MS)

    expect(first).not.toHaveBeenCalled()
    expect(latest).toHaveBeenCalledWith('teams')
  })
})
