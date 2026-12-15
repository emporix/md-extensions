/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { listBasicConfigurationsCall } from '@emporix/api-calls/next'
import { upsertConfiguration } from '@emporix/api-calls/platform'
import { DashboardProvider } from './Dashboard.context'
import {
  ConfigurationProvider,
  useConfiguration,
} from './ConfigurationProvider'
import type { AppState } from '../models/AppState.model'
import { DEFAULT_APP_CURRENCY } from '../constants/currency'

/** One pending configuration request per tenant, resolved in any order. */
const pending = vi.hoisted(() => {
  const resolvers = new Map<string, (value: unknown) => void>()
  return {
    request: (tenant: string) =>
      new Promise((resolve) => resolvers.set(tenant, resolve)),
    resolve: (tenant: string, value: unknown) => resolvers.get(tenant)?.(value),
    clear: () => resolvers.clear(),
  }
})

vi.mock('@emporix/api-calls/next', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/api-calls/next')
  >('@emporix/api-calls/next')
  return { ...actual, listBasicConfigurationsCall: vi.fn() }
})

vi.mock('@emporix/api-calls/platform', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/api-calls/platform')
  >('@emporix/api-calls/platform')
  return { ...actual, upsertConfiguration: vi.fn() }
})

type ListBasicConfigurations = typeof listBasicConfigurationsCall

/** The basic configuration as the API returns it, with these languages. */
const withLanguages = (...ids: string[]) => [
  { key: 'project_lang', value: JSON.stringify(ids.map((id) => ({ id }))) },
]

const appState = (tenant: string, contentLanguage = 'en'): AppState => ({
  tenant,
  language: 'en',
  token: 'token',
  contentLanguage,
  currency: DEFAULT_APP_CURRENCY,
  onError: () => {
    // NOOP
  },
})

const renderForTenant = (tenant: string, tree: ReactNode) => {
  const result = render(
    <DashboardProvider appState={appState(tenant)}>{tree}</DashboardProvider>
  )
  return (next: string) =>
    result.rerender(
      <DashboardProvider appState={appState(next)}>{tree}</DashboardProvider>
    )
}

const Languages = () => (
  <span data-testid="languages">
    {useConfiguration()
      .languages.map((language) => language.id)
      .join(',') || 'none'}
  </span>
)

describe('ConfigurationProvider on a host tenant switch', () => {
  afterEach(() => {
    cleanup()
    pending.clear()
    vi.mocked(listBasicConfigurationsCall).mockReset()
    vi.mocked(upsertConfiguration).mockReset()
  })

  it('keeps the new tenant configuration when the old response arrives late', async () => {
    vi.mocked(listBasicConfigurationsCall).mockImplementation(
      (options) =>
        pending.request(
          options?.tenant ?? ''
        ) as ReturnType<ListBasicConfigurations>
    )
    const switchTenant = renderForTenant(
      'a',
      <ConfigurationProvider>
        <Languages />
      </ConfigurationProvider>
    )

    switchTenant('b')
    await act(async () => pending.resolve('b', withLanguages('de')))
    await act(async () => pending.resolve('a', withLanguages('en')))

    expect(screen.getByTestId('languages').textContent).toBe('de')
  })

  it('drops the previous tenant configuration while the new one loads', async () => {
    vi.mocked(listBasicConfigurationsCall).mockImplementation(
      (options) =>
        pending.request(
          options?.tenant ?? ''
        ) as ReturnType<ListBasicConfigurations>
    )
    const switchTenant = renderForTenant(
      'a',
      <ConfigurationProvider>
        <Languages />
      </ConfigurationProvider>
    )
    await act(async () => pending.resolve('a', withLanguages('en')))
    expect(screen.getByTestId('languages').textContent).toBe('en')

    await act(async () => switchTenant('b'))

    expect(screen.getByTestId('languages').textContent).toBe('none')
  })

  it('does not reload the old tenant when a table-config save ends after the switch', async () => {
    vi.mocked(listBasicConfigurationsCall).mockImplementation(
      (options) =>
        pending.request(
          options?.tenant ?? ''
        ) as ReturnType<ListBasicConfigurations>
    )
    let finishSave = () => {}
    vi.mocked(upsertConfiguration).mockImplementation(
      () =>
        new Promise((resolve) => {
          finishSave = () => resolve(undefined as never)
        })
    )
    let save: ReturnType<
      typeof useConfiguration
    >['updateTableConfiguration'] = async () => {}
    const SaveHandle = () => {
      save = useConfiguration().updateTableConfiguration
      return null
    }
    const switchTenant = renderForTenant(
      'a',
      <ConfigurationProvider>
        <Languages />
        <SaveHandle />
      </ConfigurationProvider>
    )
    await act(async () => pending.resolve('a', withLanguages('en')))

    let saved = Promise.resolve()
    act(() => {
      saved = save('sites-settings', { columns: [] } as never)
    })
    switchTenant('b')
    await act(async () => pending.resolve('b', withLanguages('de')))
    await act(async () => finishSave())
    // Answers a reload of the old tenant, if the save started one.
    await act(async () => pending.resolve('a', withLanguages('en')))
    await act(async () => saved)

    expect(listBasicConfigurationsCall).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('languages').textContent).toBe('de')
  })

  it('keeps the newest response when two requests for one tenant overlap', async () => {
    let call = 0
    vi.mocked(listBasicConfigurationsCall).mockImplementation(
      () =>
        pending.request(
          `request-${++call}`
        ) as ReturnType<ListBasicConfigurations>
    )
    const tree = (
      <ConfigurationProvider>
        <Languages />
      </ConfigurationProvider>
    )
    const { rerender } = render(
      <DashboardProvider appState={appState('a')}>{tree}</DashboardProvider>
    )

    // A content-language change reloads the configuration of the same tenant.
    rerender(
      <DashboardProvider appState={appState('a', 'de')}>
        {tree}
      </DashboardProvider>
    )
    await act(async () => pending.resolve('request-2', withLanguages('de')))
    await act(async () => pending.resolve('request-1', withLanguages('en')))

    expect(screen.getByTestId('languages').textContent).toBe('de')
  })
})
