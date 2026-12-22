import { describe, expect, it, vi } from 'vitest'
import { ApiClientError } from '../services/apiClient'
import { applyEnableToggle, enabledPatch } from './enableToggle'

describe('applyEnableToggle', () => {
  it('keeps the new value when the service accepts it', async () => {
    const patch = vi.fn(async () => undefined)

    await expect(applyEnableToggle(false, true, patch)).resolves.toEqual({
      status: 'saved',
      enabled: true,
    })
    expect(patch).toHaveBeenCalledWith(true, false)
  })

  it('returns the previous value when the service rejects the change', async () => {
    const error = new Error('Agent is used by another agent')
    const patch = vi.fn(async () => {
      throw error
    })

    await expect(applyEnableToggle(true, false, patch)).resolves.toEqual({
      status: 'failed',
      enabled: true,
      error,
    })
  })

  it('asks for a forced disable when the entity offers one', async () => {
    const patch = vi.fn(async () => {
      throw new ApiClientError('in use', 409, undefined, false, true)
    })

    await expect(
      applyEnableToggle(true, false, patch, { allowForce: true })
    ).resolves.toEqual({ status: 'needsForce', enabled: true })
  })

  it('reports a force request as a failure when the entity has no forced disable', async () => {
    const patch = vi.fn(async () => {
      throw new ApiClientError('in use', 409, undefined, false, true)
    })

    const outcome = await applyEnableToggle(true, false, patch)

    expect(outcome.status).toBe('failed')
    expect(outcome.enabled).toBe(true)
  })

  it('sends the forced disable when confirmed', async () => {
    const patch = vi.fn(async () => undefined)

    await expect(
      applyEnableToggle(true, false, patch, { allowForce: true, force: true })
    ).resolves.toEqual({ status: 'saved', enabled: false })
    expect(patch).toHaveBeenCalledWith(false, true)
  })
})

describe('enabledPatch', () => {
  it('replaces /enabled, the same patch the list switch sends', () => {
    expect(enabledPatch(false)).toEqual([
      { op: 'REPLACE', path: '/enabled', value: false },
    ])
  })
})
