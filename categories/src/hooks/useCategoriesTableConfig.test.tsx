/**
 * @vitest-environment jsdom
 */
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { listBasicConfigurationsCall } from '@emporix/api-calls/next'
import { upsertConfiguration } from '@emporix/api-calls/platform'
import { DashboardProvider } from '../context/Dashboard.context'
import { ConfigurationProvider } from '../context/ConfigurationProvider'
import { RefreshValuesProvider } from '../context/RefreshValuesProvider'
import { useCategoriesTableConfig } from './useCategoriesTableConfig'

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listBasicConfigurationsCall: vi.fn(),
}))

vi.mock('@emporix/api-calls/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/platform')>()),
  upsertConfiguration: vi.fn(),
}))

const saved = {
  key: 'ext_categories',
  columns: [{ key: 'code', label: 'Code', visible: false }],
  mixins: [{ key: 'seo.title', label: { en: 'Title' }, type: 'TEXT' }],
}

const wrapper = ({ children }: { children: ReactNode }) => (
  <DashboardProvider
    appState={{
      tenant: 'tnt',
      token: 'token',
      language: 'en',
      contentLanguage: 'en',
      onError: () => undefined,
    }}
  >
    <ConfigurationProvider>
      <RefreshValuesProvider>{children}</RefreshValuesProvider>
    </ConfigurationProvider>
  </DashboardProvider>
)

// Scenario 2 (data side of the CL TableExtensions)
describe('useCategoriesTableConfig', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('reads and stores the ext_categories preference in the MD shape', async () => {
    // The stored preference, as the configuration service returns it.
    vi.mocked(listBasicConfigurationsCall).mockResolvedValue([
      {
        key: saved.key,
        value: { table: { columns: saved.columns, mixins: saved.mixins } },
      },
    ] as never)
    vi.mocked(upsertConfiguration).mockResolvedValue({} as never)
    const { result } = renderHook(() => useCategoriesTableConfig(), {
      wrapper,
    })

    await waitFor(() =>
      expect(result.current.visibleColumns).toEqual(saved.columns)
    )
    expect(result.current.visibleMixins).toEqual(saved.mixins)

    const columns = [{ key: 'code', label: 'Code', visible: true }]
    await act(async () => {
      await result.current.saveTableConfig(columns, [])
    })

    expect(upsertConfiguration).toHaveBeenCalledWith(
      'ext_categories',
      { value: { table: { columns, mixins: [] } } },
      { tenant: 'tnt' }
    )
    // The saved preference is read back.
    expect(listBasicConfigurationsCall).toHaveBeenCalledTimes(2)
  })
})
