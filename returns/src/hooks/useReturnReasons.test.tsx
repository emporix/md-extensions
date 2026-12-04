/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'

import { useReturnReasons } from './useReturnReasons'

const configuration = vi.hoisted(() => ({
  getSingleConfiguration: vi.fn(),
}))

vi.mock('./api/configuration', () => ({
  useConfigurationApi: () => configuration,
}))

const httpError = (status: number) =>
  new AxiosError('failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  configuration.getSingleConfiguration.mockReset()
})

describe('useReturnReasons', () => {
  it('reads the reason list from the tenant configuration', async () => {
    configuration.getSingleConfiguration.mockResolvedValue({
      key: 'return_reasons',
      value: [{ code: 'DAMAGED', name: { en: 'Damaged item' } }],
    })

    const { result } = renderHook(() => useReturnReasons())

    await waitFor(() =>
      expect(result.current).toEqual([
        { code: 'DAMAGED', name: { en: 'Damaged item' } },
      ])
    )
    expect(configuration.getSingleConfiguration).toHaveBeenCalledWith(
      'return_reasons'
    )
  })

  it('reads a reason list the tenant stored as JSON text', async () => {
    configuration.getSingleConfiguration.mockResolvedValue({
      key: 'return_reasons',
      value: JSON.stringify([
        { code: 'DAMAGED', name: { en: 'Damaged item' } },
        { code: 'OTHER' },
      ]),
    })

    const { result } = renderHook(() => useReturnReasons())

    await waitFor(() =>
      expect(result.current).toEqual([
        { code: 'DAMAGED', name: { en: 'Damaged item' } },
        { code: 'OTHER' },
      ])
    )
  })

  it('has no list when the tenant has not configured one', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    configuration.getSingleConfiguration.mockRejectedValue(httpError(404))

    const { result } = renderHook(() => useReturnReasons())

    await waitFor(() =>
      expect(configuration.getSingleConfiguration).toHaveBeenCalled()
    )
    expect(result.current).toEqual([])
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('has no list and logs only the status and message when the read fails otherwise', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const refused = httpError(403)
    refused.config = {
      headers: new AxiosHeaders({ Authorization: 'Bearer secret-token' }),
    }
    configuration.getSingleConfiguration.mockRejectedValue(refused)

    const { result } = renderHook(() => useReturnReasons())

    await waitFor(() =>
      expect(consoleError).toHaveBeenCalledWith(
        'Could not read the return reasons',
        { status: 403, message: 'failed' }
      )
    )
    // The request config, with its bearer token, never reaches the console.
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(
      'secret-token'
    )
    expect(result.current).toEqual([])
  })

  it('has no list when the configured value is not a list', async () => {
    configuration.getSingleConfiguration.mockResolvedValue({
      key: 'return_reasons',
      value: 'DAMAGED',
    })

    const { result } = renderHook(() => useReturnReasons())

    await waitFor(() =>
      expect(configuration.getSingleConfiguration).toHaveBeenCalled()
    )
    expect(result.current).toEqual([])
  })
})
