/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { listSchemasCall } from '@emporix/api-calls/next'
import i18n from '../../translations/i18n'
import { EmployeeDomains } from '../../configs/accessControls'
import { renderAt } from '../../test/renderWithRouter'
import CatalogsPage from '../../pages/Catalogs.page'

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}))
const permissions = vi.hoisted(() => ({ granted: [] as string[] }))
const configuration = vi.hoisted(() => ({
  saved: [] as { key: string; visible: boolean }[],
  mixins: [] as { key: string; label: Record<string, string>; type: string }[],
  // Stable reference: TableExtensions re-reads its columns when it changes.
  tableConfigurations: [] as unknown[],
  update: vi.fn(),
}))

const catalogsApi = vi.hoisted(() => ({
  getCatalogsPage: vi.fn(),
  deleteCatalog: vi.fn(),
}))

// The screens' view of the API: the hook bound to the host tenant, which the
// mock passes first so the tests can check it. The hook's own test covers
// the calls behind it.
vi.mock('../../hooks/api/catalogs', async () => {
  const { useMemo } = await vi.importActual<typeof import('react')>('react')
  const { useDashboardContext } = await vi.importActual<
    typeof import('../../context/Dashboard.context')
  >('../../context/Dashboard.context')
  return {
    useCatalogsApi: () => {
      const { tenant } = useDashboardContext()
      return useMemo(
        () => ({
          getCatalogsPage: (arg: unknown) =>
            catalogsApi.getCatalogsPage(tenant, arg),
          deleteCatalog: (arg: unknown) =>
            catalogsApi.deleteCatalog(tenant, arg),
        }),
        [tenant]
      )
    },
  }
})

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listSchemasCall: vi.fn(),
}))

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: (domain: string) => permissions.granted.includes(domain),
  }),
}))

vi.mock('../../context/ConfigurationProvider', () => ({
  useConfiguration: () => ({
    tableConfigurations: configuration.tableConfigurations,
    fetchTableConfiguration: (key: string) =>
      key === 'ext_catalogs' ? configuration.saved : [],
    fetchVisibleColumns: (key: string) =>
      key === 'ext_catalogs'
        ? configuration.saved.filter((c) => c.visible).map((c) => c.key)
        : [],
    getTableMixinColumns: (key: string) =>
      key === 'ext_catalogs' ? configuration.mixins : [],
    updateTableConfiguration: configuration.update,
  }),
}))

vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return { ...actual, useToast: () => toast }
})

const catalogs = [
  {
    id: 'summer',
    name: { en: 'Summer', de: 'Sommer' },
    status: 'visible',
    mixins: { erp: { code: 'S-1' } },
    publishedSites: ['main'],
    visibility: { visible: true, from: '2026-06-01T00:00:00.000Z' },
    metadata: { updatedAt: '2026-05-01T10:00:00.000Z' },
  },
  {
    id: 'winter',
    name: { en: 'Winter' },
    status: 'not_visible',
    publishedSites: ['main', 'de', 'fr'],
    visibility: {},
    metadata: {},
  },
  {
    id: 'draft',
    name: { en: 'Draft' },
    status: 'not_visible',
    publishedSites: [],
    visibility: {},
    metadata: {},
  },
]

const renderList = (tenant = 'tenant-a', contentLanguage?: string) =>
  renderAt('/', { list: <CatalogsPage />, detail: <div>detail</div> }, tenant, {
    contentLanguage,
  })

const table = () => screen.getByTestId('catalogs-table')

const rowFor = (name: string) => {
  const row = within(table())
    .getAllByRole('row')
    .find((r) => within(r).queryByText(name))
  if (!row) throw new Error(`no row for ${name}`)
  return row
}

/** Header text filter inputs, in column order (name, published to). */
const textFilters = () =>
  within(table())
    .getAllByRole('textbox')
    .filter((input) => !input.closest('tbody') && !input.closest('.p-calendar'))

const batchDeleteButton = () => {
  const button = screen
    .getAllByRole('button', { name: /^Delete/ })
    .find((b) => !table().contains(b))
  if (!button) throw new Error('no batch delete button')
  return button as HTMLButtonElement
}

const confirmDialog = () => screen.getByRole('dialog')

const lastQuery = () =>
  vi.mocked(catalogsApi.getCatalogsPage).mock.calls.at(-1)?.[1] as {
    currentPage?: number
    rows?: number
    sortField?: string
    sortOrder?: number | null
    filters?: Record<string, { value: unknown }>
  }

const headers = () =>
  within(table())
    .getAllByRole('columnheader')
    .map((header) => header.textContent ?? '')

describe('Catalogs list', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    permissions.granted = [
      EmployeeDomains.CATALOGS_VIEWER,
      EmployeeDomains.CATALOGS_MANAGER,
    ]
    configuration.saved = []
    configuration.mixins = []
    configuration.update.mockResolvedValue(undefined)
    vi.mocked(listSchemasCall).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })
    vi.mocked(catalogsApi.getCatalogsPage).mockResolvedValue({
      values: catalogs as never,
      totalRecords: 23,
    })
    vi.mocked(catalogsApi.deleteCatalog).mockResolvedValue(undefined)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows a page of catalogs with the six MD columns', async () => {
    renderList()

    expect(await screen.findByText('Summer')).toBeTruthy()
    expect(screen.getByText('Winter')).toBeTruthy()
    for (const header of [
      'Visible',
      'Catalog name',
      'Published to',
      'Visibility start',
      'Visibility end',
      'Last published',
    ]) {
      expect(headers().some((text) => text.includes(header))).toBe(true)
    }
    expect(catalogsApi.getCatalogsPage).toHaveBeenCalledWith(
      'tenant-a',
      expect.objectContaining({ currentPage: 1, rows: 10 })
    )
  })

  // COP-7488: the host passes the content language as the tenant configuration
  // spells it (`de-at`), the service stores BCP-47 keys (`de-AT`).
  describe('content language', () => {
    const catalogNames = () => {
      const nameColumn = headers().findIndex((text) =>
        text.includes('Catalog name')
      )
      return within(table())
        .getAllByRole('row')
        .slice(-3)
        .map((row) => row.querySelectorAll('td')[nameColumn]?.textContent)
    }

    beforeEach(() => {
      vi.mocked(catalogsApi.getCatalogsPage).mockResolvedValue({
        values: [
          { ...catalogs[0], name: { en: 'Summer', 'de-AT': 'Sommer AT' } },
          catalogs[1],
          { ...catalogs[2], name: {} },
        ] as never,
        totalRecords: 3,
      })
    })

    // Scenario 1
    it('shows the name saved under de-AT when the content language is de-at', async () => {
      renderList('tenant-a', 'de-at')

      expect(await screen.findByText('Sommer AT')).toBeTruthy()
    })

    // Scenario 2: no other language stands in for a missing name
    it('shows -- for a catalog without a name in the content language', async () => {
      renderList('tenant-a', 'de-at')
      await screen.findByText('Sommer AT')

      expect(catalogNames()).toEqual(['Sommer AT', '--', '--'])
    })

    // Scenario 2: the name filter and sort follow the name the list shows
    it('filters and sorts by the name in the content language', async () => {
      renderList('tenant-a', 'de-at')
      await screen.findByText('Sommer AT')

      fireEvent.change(textFilters()[0], { target: { value: 'Som' } })
      await waitFor(() =>
        expect(lastQuery().filters?.['name.de-AT']?.value).toBe('Som')
      )
      expect(lastQuery().filters).not.toHaveProperty(['name.en'])
      expect(lastQuery().filters).not.toHaveProperty(['name'])

      const nameHeader = within(table())
        .getAllByRole('columnheader')
        .find((header) => header.textContent?.includes('Catalog name'))
      if (!nameHeader) throw new Error('no name header')
      fireEvent.click(nameHeader)
      await waitFor(() => expect(lastQuery().sortField).toBe('name.de-AT'))
    })

    // Scenario 2: another content language starts the list over in that
    // language; no request pairs the old filter with the new language
    it('starts the list over when the content language changes', async () => {
      const { switchContentLanguage } = renderList('tenant-a', 'en')
      await screen.findByText('Summer')
      fireEvent.change(textFilters()[0], { target: { value: 'Su' } })
      await waitFor(() =>
        expect(lastQuery().filters?.['name.en']?.value).toBe('Su')
      )
      const callsBefore = vi.mocked(catalogsApi.getCatalogsPage).mock.calls
        .length

      switchContentLanguage('de-at')

      expect(await screen.findByText('Sommer AT')).toBeTruthy()
      await waitFor(() =>
        expect(
          vi.mocked(catalogsApi.getCatalogsPage).mock.calls.length
        ).toBeGreaterThan(callsBefore)
      )
      const queriesAfter = vi
        .mocked(catalogsApi.getCatalogsPage)
        .mock.calls.slice(callsBefore)
        .map(([, query]) => JSON.stringify(query))
      expect(queriesAfter.filter((query) => query.includes('Su'))).toEqual([])
    })
  })

  it('shows one site code, a count for several sites, and a dash for none', async () => {
    renderList()
    await screen.findByText('Summer')

    expect(within(rowFor('Summer')).getByText('main')).toBeTruthy()
    expect(within(rowFor('Winter')).getByText('3 site(s)')).toBeTruthy()
    expect(within(rowFor('Draft')).getByText('-')).toBeTruthy()
  })

  it('reloads with the name filter and the site filter', async () => {
    renderList()
    await screen.findByText('Summer')

    fireEvent.change(textFilters()[0], { target: { value: 'Sum' } })
    await waitFor(() =>
      expect(lastQuery().filters?.['name.en']?.value).toBe('Sum')
    )
    expect(lastQuery().currentPage).toBe(1)

    fireEvent.change(textFilters()[1], { target: { value: 'main' } })
    await waitFor(() =>
      expect(lastQuery().filters?.publishedSite?.value).toBe('main')
    )
  })

  it('sends the sort field and order of a sortable column', async () => {
    renderList()
    await screen.findByText('Summer')

    const nameHeader = within(table())
      .getAllByRole('columnheader')
      .find((header) => header.textContent?.includes('Catalog name'))
    if (!nameHeader) throw new Error('no name header')
    fireEvent.click(nameHeader)

    // The Catalog Service orders by one language, not by the whole name map
    await waitFor(() => expect(lastQuery().sortField).toBe('name.en'))
    expect(lastQuery().sortOrder).toBe(1)
  })

  describe('sort order', () => {
    const nameHeader = () => {
      const header = within(table())
        .getAllByRole('columnheader')
        .find((cell) => cell.textContent?.includes('Catalog name'))
      if (!header) throw new Error('no name header')
      return header
    }

    // The Catalog Service sorts by creation date as `createdAt`; it ignores
    // `metadata.createdAt`
    it('opens with the newest catalogs first', async () => {
      renderList()
      await screen.findByText('Summer')

      expect(
        vi.mocked(catalogsApi.getCatalogsPage).mock.calls[0]?.[1]
      ).toMatchObject({
        sortField: 'createdAt',
        sortOrder: -1,
      })
    })

    it('returns to newest first on the third click of a sorted column', async () => {
      renderList()
      await screen.findByText('Summer')

      fireEvent.click(nameHeader())
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          sortField: 'name.en',
          sortOrder: 1,
        })
      )
      fireEvent.click(nameHeader())
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          sortField: 'name.en',
          sortOrder: -1,
        })
      )
      fireEvent.click(nameHeader())
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          sortField: 'createdAt',
          sortOrder: -1,
        })
      )
    })

    // The filter reaches the list after a delay; a sort clicked meanwhile stays
    it('keeps a sort click made while a filter change is still pending', async () => {
      renderList()
      await screen.findByText('Summer')

      fireEvent.change(textFilters()[0], { target: { value: 'Sum' } })
      fireEvent.click(nameHeader())

      await waitFor(() =>
        expect(lastQuery().filters?.['name.en']?.value).toBe('Sum')
      )
      expect(lastQuery()).toMatchObject({ sortField: 'name.en', sortOrder: 1 })
    })
  })

  it('loads the requested page', async () => {
    renderList()
    await screen.findByText('Summer')

    const next = document.querySelector('.p-paginator-next')
    if (!next) throw new Error('no next-page button')
    fireEvent.click(next)

    await waitFor(() => expect(lastQuery().currentPage).toBe(2))
  })

  it('shows an error toast when the catalogs cannot be loaded', async () => {
    vi.mocked(catalogsApi.getCatalogsPage).mockRejectedValue(new Error('boom'))
    renderList()

    await waitFor(() =>
      expect(toast.showError).toHaveBeenCalledWith(
        'Error while loading catalogs. Please try again later',
        undefined
      )
    )
  })

  it('shows only the columns saved as visible under ext_catalogs', async () => {
    configuration.saved = [
      { key: 'status', visible: false },
      { key: 'name', visible: true },
      { key: 'publishedTo', visible: false },
      { key: 'visibilityStart', visible: false },
      { key: 'visibilityEnd', visible: false },
      { key: 'lastPublished', visible: true },
    ]
    renderList()
    await screen.findByText('Summer')

    const shown = headers().join('|')
    expect(shown).toContain('Catalog name')
    expect(shown).toContain('Last published')
    expect(shown).not.toContain('Published to')
    expect(shown).not.toContain('Visibility start')
  })

  it('saves hidden columns under ext_catalogs with the MD column keys', async () => {
    renderList()
    await screen.findByText('Summer')

    fireEvent.click(screen.getByTestId('table-extensions-open'))
    fireEvent.click(
      within(screen.getByTestId('column-toggle-publishedTo')).getByRole(
        'switch'
      )
    )
    fireEvent.click(screen.getByTestId('table-extensions-save'))

    await waitFor(() => expect(configuration.update).toHaveBeenCalled())
    const [key, config] = configuration.update.mock.calls[0]
    expect(key).toBe('ext_catalogs')
    expect(
      config.table.columns.map((c: { key: string; visible: boolean }) => [
        c.key,
        c.visible,
      ])
    ).toEqual([
      ['status', true],
      ['name', true],
      ['publishedTo', false],
      ['visibilityStart', true],
      ['visibilityEnd', true],
      ['lastPublished', true],
    ])
  })

  describe('mixin columns', () => {
    const erpCode = {
      key: 'erp.code',
      label: { en: 'ERP code' },
      type: 'TEXT',
    }

    it("shows a saved mixin column with each catalog's value, without filter or sort", async () => {
      configuration.mixins = [erpCode]
      renderList()
      await screen.findByText('Summer')

      expect(headers()).toContain('ERP code')
      expect(within(rowFor('Summer')).getByText('S-1')).toBeTruthy()
      const header = within(table())
        .getAllByRole('columnheader')
        .find((cell) => cell.textContent?.includes('ERP code'))
      expect(header?.getAttribute('aria-sort')).toBeNull()
    })

    it('saves a mixin attribute picked in the panel with the standard columns', async () => {
      vi.mocked(listSchemasCall).mockResolvedValue({
        values: [
          {
            id: 'erp',
            name: { en: 'ERP' },
            attributes: [
              { key: 'code', name: { en: 'ERP code' }, type: 'TEXT' },
            ],
          },
        ] as never,
        totalRecords: 1,
      })
      renderList()
      await screen.findByText('Summer')

      fireEvent.click(screen.getByTestId('table-extensions-open'))
      await waitFor(() =>
        expect(listSchemasCall).toHaveBeenCalledWith(
          { type: 'CATALOG' },
          { tenant: 'tenant-a' }
        )
      )
      fireEvent.click(
        within(screen.getByTestId('mixin-columns-dropdown')).getByRole(
          'combobox'
        )
      )
      fireEvent.mouseDown(
        await screen.findByRole('option', { name: 'erp.code' })
      )
      expect(await screen.findByTestId('erp.code-switch')).toBeTruthy()
      fireEvent.click(screen.getByTestId('table-extensions-save'))

      await waitFor(() => expect(configuration.update).toHaveBeenCalled())
      const [key, config] = configuration.update.mock.calls[0]
      expect(key).toBe('ext_catalogs')
      expect(config.table.mixins).toEqual([erpCode])
      expect(config.table.columns).toHaveLength(6)
    })

    it('keeps the saved mixin columns when a standard column is toggled', async () => {
      configuration.mixins = [erpCode]
      renderList()
      await screen.findByText('Summer')

      fireEvent.click(screen.getByTestId('table-extensions-open'))
      fireEvent.click(
        within(screen.getByTestId('column-toggle-status')).getByRole('switch')
      )
      fireEvent.click(screen.getByTestId('table-extensions-save'))

      await waitFor(() => expect(configuration.update).toHaveBeenCalled())
      const [, config] = configuration.update.mock.calls[0]
      expect(config.table.mixins).toEqual([erpCode])
      expect(
        config.table.columns.find(
          (c: { key: string; visible: boolean }) => c.key === 'status'
        )?.visible
      ).toBe(false)
    })

    it('keeps the mixin column choice disabled for a viewer', async () => {
      permissions.granted = [EmployeeDomains.CATALOGS_VIEWER]
      configuration.mixins = [erpCode]
      renderList()
      await screen.findByText('Summer')

      fireEvent.click(screen.getByTestId('table-extensions-open'))
      expect(
        within(screen.getByTestId('mixin-columns-dropdown'))
          .getByRole('combobox')
          .getAttribute('aria-disabled')
      ).toBe('true')
      expect(
        (
          within(screen.getByTestId('erp.code-switch')).getByRole(
            'switch'
          ) as HTMLInputElement
        ).disabled
      ).toBe(true)
      expect(
        (screen.getByTestId('erp.code-edit-button') as HTMLButtonElement)
          .disabled
      ).toBe(true)
    })
  })

  it('keeps add, row delete, batch delete and column save disabled for a viewer', async () => {
    permissions.granted = [EmployeeDomains.CATALOGS_VIEWER]
    renderList()
    await screen.findByText('Summer')

    expect(
      (screen.getByTestId('catalogs-create') as HTMLButtonElement).disabled
    ).toBe(true)
    expect(
      (
        within(rowFor('Summer')).getByRole('button', {
          name: 'Delete',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true)
    expect(batchDeleteButton().disabled).toBe(true)
    fireEvent.click(screen.getByTestId('table-extensions-open'))
    expect(
      (screen.getByTestId('table-extensions-save') as HTMLButtonElement)
        .disabled
    ).toBe(true)
  })

  it('opens the edit page on row click and from the edit action', async () => {
    renderList()
    fireEvent.click(await screen.findByText('Winter'))
    expect(screen.getByTestId('location').textContent).toBe('/winter')

    cleanup()
    renderList()
    await screen.findByText('Summer')
    fireEvent.click(
      within(rowFor('Summer')).getByRole('button', { name: 'Edit' })
    )
    expect(screen.getByTestId('location').textContent).toBe('/summer')
  })

  it('opens the add page from the add button', async () => {
    renderList()
    await screen.findByText('Summer')
    fireEvent.click(screen.getByTestId('catalogs-create'))

    expect(screen.getByTestId('location').textContent).toBe('/add')
  })

  it('deletes one catalog after confirmation and reloads the table', async () => {
    renderList()
    await screen.findByText('Summer')

    fireEvent.click(
      within(rowFor('Summer')).getByRole('button', { name: 'Delete' })
    )
    fireEvent.click(
      within(confirmDialog()).getByRole('button', { name: 'Yes' })
    )

    await waitFor(() =>
      expect(catalogsApi.deleteCatalog).toHaveBeenCalledWith(
        'tenant-a',
        'summer'
      )
    )
    await waitFor(() =>
      expect(catalogsApi.getCatalogsPage).toHaveBeenCalledTimes(2)
    )
  })

  it('deletes nothing when the confirmation is cancelled', async () => {
    renderList()
    await screen.findByText('Summer')

    fireEvent.click(
      within(rowFor('Summer')).getByRole('button', { name: 'Delete' })
    )
    fireEvent.click(
      within(confirmDialog()).getByRole('button', { name: 'Cancel' })
    )

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(catalogsApi.deleteCatalog).not.toHaveBeenCalled()
  })

  it('batch deletes the selected catalogs, clears the selection and reloads', async () => {
    renderList()
    await screen.findByText('Summer')

    fireEvent.click(within(rowFor('Summer')).getByRole('checkbox'))
    fireEvent.click(within(rowFor('Draft')).getByRole('checkbox'))
    expect(batchDeleteButton().textContent).toBe('Delete (2)')
    fireEvent.click(batchDeleteButton())
    fireEvent.click(
      within(confirmDialog()).getByRole('button', { name: 'Yes' })
    )

    await waitFor(() =>
      expect(catalogsApi.deleteCatalog).toHaveBeenCalledTimes(2)
    )
    expect(catalogsApi.deleteCatalog).toHaveBeenCalledWith('tenant-a', 'summer')
    expect(catalogsApi.deleteCatalog).toHaveBeenCalledWith('tenant-a', 'draft')
    await waitFor(() => expect(batchDeleteButton().textContent).toBe('Delete'))
    await waitFor(() =>
      expect(catalogsApi.getCatalogsPage).toHaveBeenCalledTimes(2)
    )
  })

  it('names the id in an error toast when a delete fails', async () => {
    vi.mocked(catalogsApi.deleteCatalog).mockRejectedValue(new Error('boom'))
    renderList()
    await screen.findByText('Summer')

    fireEvent.click(
      within(rowFor('Summer')).getByRole('button', { name: 'Delete' })
    )
    fireEvent.click(
      within(confirmDialog()).getByRole('button', { name: 'Yes' })
    )

    await waitFor(() =>
      expect(toast.showError).toHaveBeenCalledWith(
        'Error while deleting catalog summer',
        undefined
      )
    )
  })

  it('opens and deletes a catalog whose id needs URL encoding', async () => {
    vi.mocked(catalogsApi.getCatalogsPage).mockResolvedValue({
      values: [{ ...catalogs[0], id: 'a/b', name: { en: 'Slash' } }] as never,
      totalRecords: 1,
    })
    renderList()
    await screen.findByText('Slash')

    fireEvent.click(
      within(rowFor('Slash')).getByRole('button', { name: 'Delete' })
    )
    fireEvent.click(
      within(confirmDialog()).getByRole('button', { name: 'Yes' })
    )
    await waitFor(() =>
      expect(catalogsApi.deleteCatalog).toHaveBeenCalledWith('tenant-a', 'a/b')
    )

    fireEvent.click(screen.getByText('Slash'))
    expect(screen.getByTestId('location').textContent).toBe('/a%2Fb')
  })

  it('drops the selection and the rows when the host switches tenant', async () => {
    const { switchTenant } = renderList('tenant-a')
    await screen.findByText('Summer')
    fireEvent.click(within(rowFor('Summer')).getByRole('checkbox'))
    expect(batchDeleteButton().textContent).toBe('Delete (1)')

    vi.mocked(catalogsApi.getCatalogsPage).mockReturnValue(
      new Promise(() => {})
    )
    switchTenant('tenant-b')

    await waitFor(() => expect(batchDeleteButton().textContent).toBe('Delete'))
    expect(screen.queryByText('Summer')).toBeNull()
    expect(catalogsApi.getCatalogsPage).toHaveBeenLastCalledWith(
      'tenant-b',
      expect.anything()
    )
  })
})
