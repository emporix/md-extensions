import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDebouncedWriter } from './debouncedWriter'

describe('createDebouncedWriter', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('writes only the last value, once, after the pause', () => {
    const write = vi.fn()
    const writer = createDebouncedWriter(write, 250)

    writer.schedule('P')
    vi.advanceTimersByTime(100)
    writer.schedule('Pr')
    vi.advanceTimersByTime(249)
    expect(write).not.toHaveBeenCalled()
    expect(writer.isPending()).toBe(true)

    vi.advanceTimersByTime(1)
    expect(write).toHaveBeenCalledTimes(1)
    expect(write).toHaveBeenCalledWith('Pr')
    expect(writer.isPending()).toBe(false)
  })

  it('drops a waiting write on cancel', () => {
    const write = vi.fn()
    const writer = createDebouncedWriter(write, 250)

    writer.schedule('Promo')
    writer.cancel()
    vi.advanceTimersByTime(1000)

    expect(write).not.toHaveBeenCalled()
    expect(writer.isPending()).toBe(false)
  })
})
