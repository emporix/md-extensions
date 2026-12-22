/** @vitest-environment jsdom */
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Configuration } from '../models/Configuration.model'
import {
  ConfigurationProvider,
  useConfiguration,
} from './ConfigurationProvider'

const mocks = vi.hoisted(() => ({
  listBasicConfigurationsCall: vi.fn(),
  upsertConfiguration: vi.fn(),
  tenant: 'tenant-a',
  contentLanguage: 'en',
}))

vi.mock('@emporix/api-calls/next', () => ({
  listBasicConfigurationsCall: mocks.listBasicConfigurationsCall,
}))
// The tests answer with a parsed configuration, so parsing passes it through.
vi.mock('@emporix/api-calls/platform', () => ({
  parseBasicConfiguration: (configuration: unknown) => configuration,
  upsertConfiguration: mocks.upsertConfiguration,
}))
vi.mock('./Dashboard.context', () => ({
  useDashboardContext: () => ({
    tenant: mocks.tenant,
    contentLanguage: mocks.contentLanguage,
  }),
}))

const configWithTables = (count: number) =>
  ({
    tableConfigurations: Array.from({ length: count }, (_, index) => ({
      key: `table-${index}`,
      columns: [],
      mixins: [],
    })),
  }) as unknown as Configuration

const deferred = () => {
  let resolve: (value: Configuration) => void = () => undefined
  const promise = new Promise<Configuration>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

const Probe = () => {
  const { isConfigurationLoaded, tableConfigurations } = useConfiguration()
  return (
    <span data-testid="state">
      {`${isConfigurationLoaded}:${tableConfigurations.length}`}
    </span>
  )
}

const tree = () => (
  <ConfigurationProvider>
    <Probe />
  </ConfigurationProvider>
)

const state = () => screen.getByTestId('state').textContent

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  mocks.tenant = 'tenant-a'
  mocks.contentLanguage = 'en'
})

const settle = () =>
  act(async () => {
    await Promise.resolve()
  })

describe('ConfigurationProvider', () => {
  it('is loaded once the configuration of the tenant arrives', async () => {
    const answer = deferred()
    mocks.listBasicConfigurationsCall.mockReturnValue(answer.promise)
    render(tree())
    expect(state()).toBe('false:0')

    await act(async () => answer.resolve(configWithTables(1)))

    expect(state()).toBe('true:1')
  })

  it('waits again for a new tenant and ignores a late answer for the old one', async () => {
    const forA = deferred()
    const forB = deferred()
    mocks.listBasicConfigurationsCall
      .mockReturnValueOnce(forA.promise)
      .mockReturnValueOnce(forB.promise)
    const { rerender } = render(tree())

    mocks.tenant = 'tenant-b'
    rerender(tree())
    expect(mocks.listBasicConfigurationsCall).toHaveBeenLastCalledWith({
      tenant: 'tenant-b',
    })
    expect(state()).toBe('false:0')

    await act(async () => forB.resolve(configWithTables(2)))
    expect(state()).toBe('true:2')

    await act(async () => forA.resolve(configWithTables(1)))
    expect(state()).toBe('true:2')
  })

  it('counts a failed request as loaded', async () => {
    mocks.listBasicConfigurationsCall.mockRejectedValue(new Error('offline'))
    render(tree())

    await settle()

    expect(state()).toBe('true:0')
  })

  it('gives a new tenant no settings when its request fails', async () => {
    mocks.listBasicConfigurationsCall
      .mockResolvedValueOnce(configWithTables(1))
      .mockRejectedValueOnce(new Error('offline'))
    const { rerender } = render(tree())
    await settle()
    expect(state()).toBe('true:1')

    mocks.tenant = 'tenant-b'
    rerender(tree())
    await settle()

    expect(state()).toBe('true:0')
  })

  it('keeps the settings of the same tenant when a refresh fails', async () => {
    mocks.listBasicConfigurationsCall
      .mockResolvedValueOnce(configWithTables(1))
      .mockRejectedValueOnce(new Error('offline'))
    const { rerender } = render(tree())
    await settle()

    mocks.contentLanguage = 'de'
    rerender(tree())
    await settle()

    expect(mocks.listBasicConfigurationsCall).toHaveBeenCalledTimes(2)
    expect(state()).toBe('true:1')
  })

  it('does not reload the old tenant when a table-config save ends after the switch', async () => {
    const forB = deferred()
    mocks.listBasicConfigurationsCall
      .mockResolvedValueOnce(configWithTables(1))
      .mockReturnValueOnce(forB.promise)
    let finishSave = () => {}
    mocks.upsertConfiguration.mockImplementation(
      () =>
        new Promise<void>((done) => {
          finishSave = () => done()
        })
    )
    let save: ReturnType<
      typeof useConfiguration
    >['updateTableConfiguration'] = async () => {}
    const SaveHandle = () => {
      save = useConfiguration().updateTableConfiguration
      return null
    }
    const withSave = () => (
      <ConfigurationProvider>
        <Probe />
        <SaveHandle />
      </ConfigurationProvider>
    )
    const { rerender } = render(withSave())
    await settle()
    expect(state()).toBe('true:1')

    let saved = Promise.resolve()
    act(() => {
      saved = save('table-0', { columns: [] } as never)
    })
    mocks.tenant = 'tenant-b'
    rerender(withSave())
    await act(async () => finishSave())
    await act(async () => saved)
    await act(async () => forB.resolve(configWithTables(2)))

    expect(mocks.upsertConfiguration).toHaveBeenCalledWith(
      'table-0',
      { value: { columns: [] } },
      { tenant: 'tenant-a' }
    )
    expect(mocks.listBasicConfigurationsCall).toHaveBeenCalledTimes(2)
    expect(state()).toBe('true:2')
  })
})
