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
import {
  CategoryType,
  createCategoryCall,
  deleteCategoryCall,
  getCategoryCall,
  getConfigurationCall,
  listCategoriesCall,
  listCategoryParentsCall,
  listCategoryTreesCall,
  patchCategoryCall,
  rebuildCategoryTreeCall,
} from '@emporix/api-calls/next'
import { upsertConfiguration } from '@emporix/api-calls/platform'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import i18n from '../translations/i18n'
import { EmployeeDomains } from '../configs/accessControls'
import { renderAt } from '../test/renderWithRouter'
import ClassificationsListPage from './ClassificationsList.page'

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
  showToast: vi.fn(),
}))
const permissions = vi.hoisted(() => ({ granted: [] as string[] }))
const tableConfig = vi.hoisted(() => ({
  columns: [] as { key: string; label: string; visible: boolean }[],
  mixins: [] as unknown[],
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listCategoriesCall: vi.fn(),
  getConfigurationCall: vi.fn(),
  deleteCategoryCall: vi.fn(),
  listCategoryParentsCall: vi.fn(),
  rebuildCategoryTreeCall: vi.fn(),
  listCategoryTreesCall: vi.fn(),
  getCategoryCall: vi.fn(),
  patchCategoryCall: vi.fn(),
  createCategoryCall: vi.fn(),
}))

vi.mock('@emporix/api-calls/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/platform')>()),
  upsertConfiguration: vi.fn(),
}))

// The real conversion runs; the spy keeps the table state the list sent.
vi.mock('@emporix/api-calls/primereact', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@emporix/api-calls/primereact')>()
  return { ...actual, fromDataTableState: vi.fn(actual.fromDataTableState) }
})

vi.mock('../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: (domain: string) => permissions.granted.includes(domain),
  }),
}))

vi.mock('../context/ConfigurationProvider', () => ({
  useConfiguration: () => ({
    contentLanguage: 'en',
    languages: [{ id: 'en' }],
    currencies: [],
  }),
}))

vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return { ...actual, useToast: () => toast }
})

const classification = (id: string, name: string, extra: object = {}) => ({
  id,
  code: id.toUpperCase(),
  localizedName: { en: name, de: `${name} (de)` },
  published: true,
  position: 0,
  validity: {},
  ...extra,
})

// `material` is a root; the other two hang below the `fit` root.
const classifications = [
  classification('slim', 'Slim', {
    parentId: 'fit',
    validity: { from: '2031-03-05T10:00:00.000Z' },
  }),
  classification('wide', 'Wide', { parentId: 'fit', published: false }),
  classification('material', 'Material'),
]

const treeNode = (
  id: string,
  position: number,
  subcategories: object[] = []
) => ({
  id,
  position,
  published: true,
  code: id.toUpperCase(),
  localizedName: { en: id.charAt(0).toUpperCase() + id.slice(1) },
  subcategories,
})

// fit (0) → slim (0), wide (1); material (1)
const trees = () => [
  treeNode('fit', 0, [treeNode('slim', 0), treeNode('wide', 1)]),
  treeNode('material', 1),
]

const notFound = () =>
  Object.assign(new Error('404'), { response: { status: 404 } })

const renderList = (path = '/', options?: Parameters<typeof renderAt>[3]) =>
  renderAt(
    path,
    { list: <ClassificationsListPage />, detail: <div>detail</div> },
    'tnt',
    options
  )

// The pagination keeps page and rows in the live hash, so the tree view, which
// shares the query string with it, is rendered in the real hash router.
const renderTreeView = (path: string, contentLanguage?: string) =>
  renderList(path, { hashRouter: true, contentLanguage })

const searchParam = (name: string) =>
  new URLSearchParams(screen.getByTestId('search').textContent ?? '').get(name)

const table = () => screen.getByTestId('classifications-table')

const rowFor = (text: string) => {
  const row = within(table())
    .getAllByRole('row')
    .find((r) => within(r).queryByText(text))
  if (!row) throw new Error(`no row for ${text}`)
  return row
}

const rowButton = (rowText: string, name: string) =>
  within(rowFor(rowText)).getByRole('button', { name }) as HTMLButtonElement

const batchDeleteButton = () => {
  const button = screen
    .getAllByRole('button', { name: /^Delete/ })
    .find((b) => !table().contains(b))
  if (!button) throw new Error('no batch delete button')
  return button as HTMLButtonElement
}

const addButton = () =>
  screen.getByTestId('classifications-add') as HTMLButtonElement

const confirm = () =>
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes' })
  )

const select = (...names: string[]) =>
  names.forEach((name) =>
    fireEvent.click(within(rowFor(name)).getByRole('checkbox'))
  )

const openSettings = async () => {
  fireEvent.click(screen.getByTestId('classifications-table-extensions-open'))
  return screen.findByTestId('classifications-table-extensions-panel')
}

const toggleColumn = (panel: HTMLElement, key: string) => {
  const toggle = within(panel).getByTestId(
    `classifications-table-extensions-toggle-${key}`
  )
  fireEvent.click(toggle.querySelector('input') ?? toggle)
}

const inputIn = (testId: string) => {
  const input = screen.getByTestId(testId).querySelector('input')
  if (!input) throw new Error(`no input in ${testId}`)
  return input
}

const treeRow = (label: string) => {
  const content = within(screen.getByTestId('categories-tree'))
    .getByText(label)
    .closest('.p-treenode-content')
  if (!content) throw new Error(`no tree row ${label}`)
  return content as HTMLElement
}

// What PrimeReact's tree drag and drop reads from the DOM event.
const dataTransfer = () => ({
  setData: vi.fn(),
  types: ['text', 'categories'],
  dropEffect: '',
})

const rebuiltRoots = () =>
  vi
    .mocked(rebuildCategoryTreeCall)
    .mock.calls.map(([root]) => root)
    .sort()

describe('Classifications list', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    permissions.granted = [
      EmployeeDomains.CATEGORIES_VIEWER,
      EmployeeDomains.CATEGORIES_MANAGER,
    ]
    tableConfig.columns = []
    tableConfig.mixins = []
    // The stored `ext_classifications` configuration, read and written
    // through the single-configuration calls.
    vi.mocked(getConfigurationCall).mockImplementation(
      async (key) =>
        ({
          key,
          value: {
            table: { columns: tableConfig.columns, mixins: tableConfig.mixins },
          },
        }) as never
    )
    vi.mocked(upsertConfiguration).mockImplementation(async (key, data) => {
      const { table } = data.value as {
        table: { columns: never[]; mixins: unknown[] }
      }
      tableConfig.columns = table.columns
      tableConfig.mixins = table.mixins
      return { key, value: data.value } as never
    })
    vi.mocked(listCategoriesCall).mockResolvedValue({
      values: classifications as never,
      totalRecords: 12,
    })
    vi.mocked(deleteCategoryCall).mockResolvedValue()
    vi.mocked(listCategoryParentsCall).mockImplementation(async (id) => {
      if (id === 'material' || id === 'fit') throw notFound()
      return { values: [{ id: 'fit' }], totalRecords: 1 } as never
    })
    vi.mocked(rebuildCategoryTreeCall).mockImplementation(
      async (rootId) =>
        (trees().find(({ id }) => id === rootId) ??
          treeNode(rootId, 9)) as never
    )
    vi.mocked(listCategoryTreesCall).mockResolvedValue(trees() as never)
    vi.mocked(getCategoryCall).mockImplementation(
      async (id) => ({ id, metadata: { version: 3 } }) as never
    )
    vi.mocked(patchCategoryCall).mockResolvedValue()
    vi.mocked(createCategoryCall).mockResolvedValue({ id: 'new-id' })
  })

  afterEach(() => {
    cleanup()
    window.location.hash = ''
    vi.clearAllMocks()
    vi.mocked(listCategoriesCall).mockReset()
    vi.mocked(deleteCategoryCall).mockReset()
    vi.mocked(listCategoryParentsCall).mockReset()
    vi.mocked(rebuildCategoryTreeCall).mockReset()
  })

  describe('table', () => {
    it('pages through classifications only, unpublished included, newest first, with the name and validity columns', async () => {
      renderList()

      expect(await screen.findByText('Slim')).toBeTruthy()
      expect(screen.getByText('Wide')).toBeTruthy()
      expect(screen.getByText('Classifications')).toBeTruthy()
      const headers = within(table())
        .getAllByRole('columnheader')
        .map((header) => header.textContent ?? '')
      for (const header of ['Name', 'Valid From', 'Valid To']) {
        expect(headers.some((text) => text.includes(header))).toBe(true)
      }
      expect(within(rowFor('Slim')).getByText(/2031/)).toBeTruthy()
      // No validity date reads as MD's placeholder.
      expect(within(rowFor('Wide')).getAllByText('--')).toHaveLength(2)

      const pagination = vi.mocked(fromDataTableState).mock.calls[0][0]
      const [params, options] = vi.mocked(listCategoriesCall).mock.calls[0]
      expect(options).toEqual({ tenant: 'tnt' })
      expect(pagination).toMatchObject({
        currentPage: 1,
        rows: 10,
        sortField: 'metadata.createdAt',
        sortOrder: -1,
      })
      // Newest first, classifications only, unpublished ones too, not only roots.
      expect(params).toMatchObject({
        pageNumber: 1,
        pageSize: 10,
        sort: 'metadata.createdAt:DESC',
        q: `type:${CategoryType.CLASSIFICATION}`,
        showUnpublished: true,
      })
      expect(params).not.toHaveProperty('showRoots')
      // The paginator reports the service total, not the rows on the page.
      expect(within(table()).getByText(/12/)).toBeTruthy()
    })

    it('shows the empty text when there is no classification', async () => {
      vi.mocked(listCategoriesCall).mockResolvedValue({
        values: [],
        totalRecords: 0,
      })
      renderList()

      expect(await screen.findByText('No classification yet')).toBeTruthy()
    })

    it('reports classifications that could not be loaded', async () => {
      vi.mocked(listCategoriesCall).mockRejectedValue(new Error('down'))
      renderList()

      await waitFor(() =>
        expect(toast.showError).toHaveBeenCalledWith(
          'Error while loading classifications.',
          ''
        )
      )
    })

    it('filters by name', async () => {
      renderList()
      await screen.findByText('Slim')
      const nameFilter = within(table())
        .getAllByRole('textbox')
        .find((input) => input.closest('th'))
      if (!nameFilter) throw new Error('no name filter')

      fireEvent.change(nameFilter, { target: { value: 'sli' } })

      await waitFor(() =>
        expect(vi.mocked(fromDataTableState).mock.lastCall?.[0]).toMatchObject({
          filters: {
            'localizedName.en': { value: 'sli', matchMode: 'contains' },
          },
        })
      )
    })

    it('registers the date filters on the validity fields', async () => {
      renderList()
      await screen.findByText('Slim')

      await waitFor(() =>
        expect(vi.mocked(fromDataTableState).mock.lastCall?.[0]).toMatchObject({
          filters: {
            'validity.from': { value: null, matchMode: 'gte' },
            'validity.to': { value: null, matchMode: 'lte' },
          },
        })
      )
    })

    /** Picks `days` in the calendar the input opens (its latest panel). */
    const pickDays = async (input: HTMLInputElement, days: string[]) => {
      fireEvent.focus(input)
      fireEvent.click(input)
      for (const day of days) {
        const cell = await waitFor(() => {
          const panels = document.querySelectorAll('.p-datepicker')
          const found = [
            ...(panels[panels.length - 1]?.querySelectorAll<HTMLElement>(
              'td:not(.p-datepicker-other-month) span'
            ) ?? []),
          ].find((span) => span.textContent?.trim() === day)
          if (!found) throw new Error('no day in the calendar')
          return found
        })
        fireEvent.click(cell)
      }
    }

    // Valid From and Valid To are the two ends of one range: Valid From is the
    // picked day on (gte), Valid To up to the end of the picked day (lte)
    it('sends the day picked in Valid From as gte and in Valid To as lte', async () => {
      renderList()
      await screen.findByText('Slim')
      const [validFrom, validTo] = table().querySelectorAll<HTMLInputElement>(
        'thead .p-calendar input'
      )
      const lastFilter = (key: string) =>
        vi.mocked(fromDataTableState).mock.lastCall?.[0]?.filters?.[key]
      const today = new Date()
      const dayOfShownMonth = (day: number) =>
        new Date(today.getFullYear(), today.getMonth(), day).toISOString()

      await pickDays(validFrom, ['11'])
      await waitFor(() =>
        expect(lastFilter('validity.from')).toMatchObject({
          value: dayOfShownMonth(11),
          matchMode: 'gte',
        })
      )

      await pickDays(validTo, ['17'])
      await waitFor(() =>
        expect(lastFilter('validity.to')).toMatchObject({
          value: dayOfShownMonth(17),
          matchMode: 'lte',
        })
      )
      expect(lastFilter('validity.from')).toMatchObject({
        value: dayOfShownMonth(11),
        matchMode: 'gte',
      })
    })

    it('opens a classification on row click and on row edit', async () => {
      const { unmount } = renderList()
      fireEvent.click(await screen.findByText('Slim'))
      expect(screen.getByTestId('location').textContent).toBe('/slim')
      unmount()

      renderList()
      await screen.findByText('Slim')
      fireEvent.click(rowButton('Wide', 'Edit'))
      expect(screen.getByTestId('location').textContent).toBe('/wide')
    })

    it('opens the add page from the header button in the list view', async () => {
      renderList()
      await screen.findByText('Slim')
      expect(addButton().textContent).toBe('Add new Classification')

      fireEvent.click(addButton())

      expect(screen.getByTestId('location').textContent).toBe('/add')
    })

    it('drops the rows of the previous tenant and loads the new one', async () => {
      const { switchTenant } = renderList()
      await screen.findByText('Slim')
      select('Slim')
      vi.mocked(listCategoriesCall).mockResolvedValue({
        values: [classification('other', 'Other')] as never,
        totalRecords: 1,
      })

      switchTenant('tnt2')

      expect(await screen.findByText('Other')).toBeTruthy()
      expect(screen.queryByText('Slim')).toBeNull()
      expect(vi.mocked(listCategoriesCall).mock.lastCall?.[1]).toEqual({
        tenant: 'tnt2',
      })
      expect(batchDeleteButton().textContent).toBe('Delete')
    })

    it('ignores a response that arrives after a newer request', async () => {
      let resolveFirst: (value: never) => void = () => undefined
      vi.mocked(listCategoriesCall).mockImplementationOnce(
        () => new Promise((resolve) => (resolveFirst = resolve))
      )
      const { switchTenant } = renderList()
      await waitFor(() => expect(listCategoriesCall).toHaveBeenCalledTimes(1))
      vi.mocked(listCategoriesCall).mockResolvedValue({
        values: [classification('other', 'Other')] as never,
        totalRecords: 1,
      })

      switchTenant('tnt2')
      expect(await screen.findByText('Other')).toBeTruthy()
      resolveFirst({ values: classifications, totalRecords: 12 } as never)

      await waitFor(() => expect(screen.queryByText('Slim')).toBeNull())
      expect(screen.getByText('Other')).toBeTruthy()
    })
  })

  // COP-7488 / COP-7332: the host passes the content language as the tenant
  // configuration spells it (`de-at`), the service stores BCP-47 keys (`de-AT`).
  describe('content language', () => {
    const regional = [
      classification('slim', 'Slim', {
        localizedName: { en: 'Slim', 'de-AT': 'Schmal' },
      }),
      classification('wide', 'Wide', { localizedName: { en: 'Wide' } }),
      classification('blank', 'Blank', { localizedName: {} }),
    ]

    const nameCell = (rowIndex: number) => {
      const headerTexts = within(table())
        .getAllByRole('columnheader')
        .map((header) => header.textContent ?? '')
      const column = headerTexts.findIndex((text) => text.includes('Name'))
      const rows = within(table()).getAllByRole('row').slice(-regional.length)
      return rows[rowIndex].querySelectorAll('td')[column]
    }

    const nameHeader = () => {
      const header = within(table())
        .getAllByRole('columnheader')
        .find((cell) => cell.textContent?.includes('Name'))
      if (!header) throw new Error('no Name header')
      return header
    }

    beforeEach(() => {
      vi.mocked(listCategoriesCall).mockResolvedValue({
        values: regional as never,
        totalRecords: regional.length,
      })
    })

    // Scenario 1
    it('shows the name saved under de-AT when the content language is de-at', async () => {
      renderList('/', { contentLanguage: 'de-at' })

      expect(await screen.findByText('Schmal')).toBeTruthy()
    })

    // Scenario 1
    it('labels tree nodes with the name saved under de-AT', async () => {
      vi.mocked(listCategoryTreesCall).mockResolvedValue([
        {
          ...treeNode('material', 0),
          localizedName: { en: 'Material', 'de-AT': 'Werkstoff' },
        },
      ] as never)
      renderTreeView('/?view=tree', 'de-at')

      expect(await screen.findByText('Werkstoff')).toBeTruthy()
    })

    // Scenario 2: no other language stands in for a missing name
    it('shows -- for a row without a name in the content language', async () => {
      renderList('/', { contentLanguage: 'de-at' })
      await screen.findByText('Schmal')

      expect(nameCell(1).textContent).toBe('--')
      expect(nameCell(2).textContent).toBe('--')
    })

    // Scenario 2
    it('labels a tree node without a name in the content language --', async () => {
      vi.mocked(listCategoryTreesCall).mockResolvedValue([
        {
          ...treeNode('material', 0),
          localizedName: { en: 'Material', 'de-AT': 'Werkstoff' },
        },
        { ...treeNode('colour', 1), localizedName: { en: 'Colour' } },
      ] as never)
      renderTreeView('/?view=tree', 'de-at')
      await screen.findByText('Werkstoff')

      const labels = [...document.querySelectorAll('.p-treenode-label')].map(
        (label) => label.textContent?.trim()
      )
      expect(labels).toEqual(['Werkstoff', '--'])
    })

    // Scenario 2: the Name filter matches the name the list shows
    it('filters by the name in the content language', async () => {
      renderList('/', { contentLanguage: 'de-at' })
      await screen.findByText('Schmal')
      const nameFilter = within(table())
        .getAllByRole('textbox')
        .find((input) => input.closest('th'))
      if (!nameFilter) throw new Error('no name filter')

      fireEvent.change(nameFilter, { target: { value: 'sch' } })

      await waitFor(() =>
        expect(vi.mocked(fromDataTableState).mock.lastCall?.[0]).toMatchObject({
          filters: {
            'localizedName.de-AT': { value: 'sch', matchMode: 'contains' },
          },
        })
      )
      expect(
        vi.mocked(fromDataTableState).mock.lastCall?.[0]?.filters
      ).not.toHaveProperty('localizedName')
    })

    // Scenario 3
    it('sorts by the name in the content language, A–Z then Z–A', async () => {
      renderList('/', { contentLanguage: 'de-at' })
      await screen.findByText('Schmal')

      fireEvent.click(nameHeader())
      await waitFor(() =>
        expect(vi.mocked(fromDataTableState).mock.lastCall?.[0]).toMatchObject({
          sortField: 'localizedName.de-AT',
          sortOrder: 1,
        })
      )

      fireEvent.click(nameHeader())
      await waitFor(() =>
        expect(vi.mocked(fromDataTableState).mock.lastCall?.[0]).toMatchObject({
          sortField: 'localizedName.de-AT',
          sortOrder: -1,
        })
      )
    })

    // Scenario 3
    it('sorts by the plain content language code as it is', async () => {
      renderList()
      await screen.findByText('Slim')

      fireEvent.click(nameHeader())

      await waitFor(() =>
        expect(vi.mocked(fromDataTableState).mock.lastCall?.[0]).toMatchObject({
          sortField: 'localizedName.en',
          sortOrder: 1,
        })
      )
    })

    // The click after Z–A returns to the order the list opened with
    it('returns to newest first on the third click of the Name header', async () => {
      renderList()
      await screen.findByText('Slim')
      const lastQuery = () => vi.mocked(fromDataTableState).mock.lastCall?.[0]

      fireEvent.click(nameHeader())
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          sortField: 'localizedName.en',
          sortOrder: 1,
        })
      )
      fireEvent.click(nameHeader())
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          sortField: 'localizedName.en',
          sortOrder: -1,
        })
      )
      fireEvent.click(nameHeader())
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          sortField: 'metadata.createdAt',
          sortOrder: -1,
        })
      )
    })
  })

  describe('column settings', () => {
    it('hides the columns hidden in the ext_classifications configuration', async () => {
      tableConfig.columns = [
        { key: 'validFrom', label: 'Valid From', visible: false },
      ]
      renderList()
      await screen.findByText('Slim')

      expect(getConfigurationCall).toHaveBeenCalledWith('ext_classifications', {
        tenant: 'tnt',
      })
      expect(within(table()).queryByText('Valid From')).toBeNull()
      expect(within(rowFor('Slim')).queryByText(/2031/)).toBeNull()
      expect(within(table()).getAllByText('Valid To').length).toBeGreaterThan(0)
    })

    it('stores a hidden column under ext_classifications and hides it', async () => {
      renderList()
      await screen.findByText('Slim')

      toggleColumn(await openSettings(), 'validTo')
      fireEvent.click(
        screen.getByTestId('classifications-table-extensions-save')
      )

      await waitFor(() =>
        expect(upsertConfiguration).toHaveBeenCalledWith(
          'ext_classifications',
          {
            value: {
              table: {
                columns: [
                  { key: 'name', label: 'Name', visible: true },
                  { key: 'validFrom', label: 'Valid From', visible: true },
                  { key: 'validTo', label: 'Valid To', visible: false },
                ],
                mixins: [],
              },
            },
          },
          { tenant: 'tnt' }
        )
      )
      await waitFor(() =>
        expect(
          screen.queryByTestId('classifications-table-extensions-panel')
        ).toBeNull()
      )
      await waitFor(() =>
        expect(within(table()).queryByText('Valid To')).toBeNull()
      )
    })

    it('offers the three columns and no mixin picker', async () => {
      renderList()
      await screen.findByText('Slim')

      const panel = await openSettings()

      for (const key of ['name', 'validFrom', 'validTo']) {
        expect(
          within(panel).getByTestId(
            `classifications-table-extensions-toggle-${key}`
          )
        ).toBeTruthy()
      }
      expect(within(panel).queryByRole('combobox')).toBeNull()
      expect(within(panel).queryByText('Mixins')).toBeNull()
    })

    it('shows no mixin columns stored earlier but keeps them when saving', async () => {
      const stored = [
        { key: 'seo.title', label: { en: 'SEO title' }, type: 'TEXT' },
      ]
      tableConfig.mixins = stored
      renderList()
      await screen.findByText('Slim')
      expect(within(table()).queryByText('SEO title')).toBeNull()

      toggleColumn(await openSettings(), 'name')
      fireEvent.click(
        screen.getByTestId('classifications-table-extensions-save')
      )

      await waitFor(() =>
        expect(upsertConfiguration).toHaveBeenCalledWith(
          'ext_classifications',
          {
            value: {
              table: {
                columns: expect.arrayContaining([
                  { key: 'name', label: 'Name', visible: false },
                ]),
                mixins: stored,
              },
            },
          },
          { tenant: 'tnt' }
        )
      )
    })

    it('keeps the table settings open when saving fails', async () => {
      vi.mocked(upsertConfiguration).mockRejectedValue(new Error('down'))
      renderList()
      await screen.findByText('Slim')

      await openSettings()
      fireEvent.click(
        screen.getByTestId('classifications-table-extensions-save')
      )

      await waitFor(() =>
        expect(toast.showError).toHaveBeenCalledWith(
          'Failed to save column settings',
          undefined
        )
      )
      expect(
        screen.getByTestId('classifications-table-extensions-panel')
      ).toBeTruthy()
    })
  })

  describe('delete', () => {
    it('deletes one classification with its sub-classifications and rebuilds its root', async () => {
      renderList()
      await screen.findByText('Slim')

      fireEvent.click(rowButton('Slim', 'Delete'))
      const dialog = screen.getByRole('dialog')
      expect(within(dialog).getByText('Delete classification?')).toBeTruthy()
      expect(
        within(dialog).getByText(
          'Are you sure you want to delete classification Slim?'
        )
      ).toBeTruthy()
      confirm()

      await waitFor(() =>
        expect(toast.showSuccess).toHaveBeenCalledWith(
          'Classifications deleted successfully'
        )
      )
      expect(toast.showSuccess).toHaveBeenCalledTimes(1)
      expect(deleteCategoryCall).toHaveBeenCalledWith(
        'slim',
        { withSubcategories: true },
        { tenant: 'tnt' }
      )
      expect(listCategoryParentsCall).toHaveBeenCalledWith(
        'slim',
        { showUnpublished: true },
        { tenant: 'tnt' }
      )
      await waitFor(() => expect(rebuiltRoots()).toEqual(['fit']))
      // The list is loaded again afterwards.
      await waitFor(() => expect(listCategoriesCall).toHaveBeenCalledTimes(2))
      expect(toast.showError).not.toHaveBeenCalled()
    })

    it('batch deletes the selection one by one with a message each and one rebuild per surviving root', async () => {
      renderList()
      await screen.findByText('Slim')
      select('Slim', 'Wide', 'Material')
      expect(batchDeleteButton().textContent).toBe('Delete (3)')

      fireEvent.click(batchDeleteButton())
      expect(
        within(screen.getByRole('dialog')).getByText(
          'Delete classifications (3)?'
        )
      ).toBeTruthy()
      confirm()

      await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledTimes(3))
      expect(
        vi.mocked(deleteCategoryCall).mock.calls.map(([id]) => id)
      ).toEqual(['slim', 'wide', 'material'])
      // `material` was a root itself, so its tree went with it.
      await waitFor(() => expect(rebuiltRoots()).toEqual(['fit']))
      await waitFor(() =>
        expect(batchDeleteButton().textContent).toBe('Delete')
      )
    })

    it('reports a failed delete, keeps it selected and rebuilds a root that could not be deleted', async () => {
      vi.mocked(deleteCategoryCall).mockImplementation(async (id) => {
        if (id === 'material') throw new Error('in use')
      })
      renderList()
      await screen.findByText('Slim')
      select('Slim', 'Material')
      fireEvent.click(batchDeleteButton())
      confirm()

      await waitFor(() =>
        expect(toast.showError).toHaveBeenCalledWith(
          'Error while deleting classifications.',
          ''
        )
      )
      expect(toast.showError).toHaveBeenCalledTimes(1)
      expect(toast.showSuccess).toHaveBeenCalledTimes(1)
      await waitFor(() => expect(rebuiltRoots()).toEqual(['fit', 'material']))
      await waitFor(() =>
        expect(batchDeleteButton().textContent).toBe('Delete (1)')
      )
    })

    it('deletes nothing when the roots cannot be resolved', async () => {
      vi.mocked(listCategoryParentsCall).mockRejectedValue(new Error('down'))
      renderList()
      await screen.findByText('Slim')

      fireEvent.click(rowButton('Slim', 'Delete'))
      confirm()

      await waitFor(() =>
        expect(toast.showError).toHaveBeenCalledWith(
          'Error while deleting classifications.',
          ''
        )
      )
      expect(deleteCategoryCall).not.toHaveBeenCalled()
      expect(rebuildCategoryTreeCall).not.toHaveBeenCalled()
      expect(toast.showSuccess).not.toHaveBeenCalled()
    })

    it('reports a tree that could not be rebuilt after the delete', async () => {
      vi.mocked(rebuildCategoryTreeCall).mockRejectedValue(new Error('down'))
      renderList()
      await screen.findByText('Slim')

      fireEvent.click(rowButton('Slim', 'Delete'))
      confirm()

      await waitFor(() =>
        expect(toast.showError).toHaveBeenCalledWith(
          'The category tree could not be refreshed',
          ''
        )
      )
      expect(toast.showSuccess).toHaveBeenCalledWith(
        'Classifications deleted successfully'
      )
    })
  })

  describe('tree view', () => {
    it('keeps the view in the URL when switching to the tree and drops it when switching back', async () => {
      renderList('/', { hashRouter: true })
      await screen.findByText('Slim')

      fireEvent.click(screen.getByRole('button', { name: 'Tree' }))

      await waitFor(() =>
        expect(screen.getByTestId('search').textContent).toContain('view=tree')
      )
      expect(await screen.findByTestId('categories-tree')).toBeTruthy()
      expect(listCategoryTreesCall).toHaveBeenCalledWith(
        { type: 'CLASSIFICATION', showUnpublished: true },
        { tenant: 'tnt' }
      )

      fireEvent.click(screen.getByRole('button', { name: 'List' }))

      await waitFor(() =>
        expect(screen.getByTestId('search').textContent).not.toContain('view=')
      )
      expect(await screen.findByTestId('classifications-table')).toBeTruthy()
    })

    it('clears the table selection when the view changes', async () => {
      renderList('/', { hashRouter: true })
      await screen.findByText('Slim')
      select('Slim')
      expect(batchDeleteButton().textContent).toBe('Delete (1)')

      fireEvent.click(screen.getByRole('button', { name: 'Tree' }))
      await screen.findByTestId('categories-tree')
      fireEvent.click(screen.getByRole('button', { name: 'List' }))
      await screen.findByText('Slim')

      expect(batchDeleteButton().textContent).toBe('Delete')
    })

    // Scenario 9 (COP-7480): the service keeps the tree a classification had
    // as a root after it got a parent.
    it('shows a classification once when the service still lists its old root tree', async () => {
      vi.mocked(listCategoryTreesCall).mockResolvedValue([
        ...trees(),
        treeNode('slim', 5, [treeNode('narrow', 0)]),
      ] as never)
      renderTreeView('/?view=tree&categoryId=slim')

      await screen.findByText('Material')
      const tree = screen.getByTestId('categories-tree')
      const topLevel = [
        ...tree.querySelectorAll(
          '.p-tree-container > .p-treenode > .p-treenode-content'
        ),
      ].map((node) => node.textContent?.trim())
      expect(topLevel).toEqual(['Fit', 'Material'])
      // The selected classification is revealed under its parent, once.
      expect(await within(tree).findAllByText('Slim')).toHaveLength(1)
    })

    it('shows the tree for ?view=tree and keeps a clicked classification in the URL', async () => {
      renderTreeView('/?view=tree')

      fireEvent.click(await screen.findByText('Material'))

      await waitFor(() => expect(searchParam('categoryId')).toBe('material'))
      expect(searchParam('view')).toBe('tree')
      expect(await screen.findByTestId('category-details-panel')).toBeTruthy()
      expect(screen.queryByTestId('classifications-table')).toBeNull()
      expect(listCategoriesCall).not.toHaveBeenCalled()
    })

    it('saves the quick edit of the selected classification', async () => {
      renderTreeView('/?view=tree&categoryId=slim')
      await screen.findByTestId('category-details-panel')
      expect(inputIn('category-panel-code').readOnly).toBe(true)

      fireEvent.change(
        within(screen.getByTestId('category-panel-name')).getAllByRole(
          'textbox'
        )[0],
        { target: { value: 'Slim fit' } }
      )
      await waitFor(() =>
        expect(
          (screen.getByTestId('category-panel-save') as HTMLButtonElement)
            .disabled
        ).toBe(false)
      )
      fireEvent.click(screen.getByTestId('category-panel-save'))

      await waitFor(() =>
        expect(patchCategoryCall).toHaveBeenCalledWith(
          'slim',
          {
            id: 'slim',
            localizedName: { en: 'Slim fit' },
            metadata: { version: 3 },
          },
          { publish: undefined },
          { tenant: 'tnt' }
        )
      )
      await waitFor(() =>
        expect(toast.showSuccess).toHaveBeenCalledWith('Updated category!')
      )
      expect(rebuiltRoots()).toEqual(['fit'])
    })

    it('opens the add panel from the header button and creates a top-level classification', async () => {
      renderTreeView('/?view=tree')
      await screen.findByText('Material')

      fireEvent.click(addButton())

      const panel = await screen.findByTestId('new-category-panel')
      expect(within(panel).getByText('Top level')).toBeTruthy()
      expect(screen.getByTestId('location').textContent).toBe('/')
      fireEvent.change(
        within(screen.getByTestId('category-panel-name')).getAllByRole(
          'textbox'
        )[0],
        { target: { value: 'Season' } }
      )
      fireEvent.change(inputIn('category-panel-code'), {
        target: { value: 'SEASON' },
      })
      fireEvent.click(screen.getByTestId('new-category-create'))

      await waitFor(() =>
        expect(createCategoryCall).toHaveBeenCalledWith(
          expect.objectContaining({
            code: 'SEASON',
            localizedName: { en: 'Season' },
            published: true,
            type: 'CLASSIFICATION',
            parentId: undefined,
            // After fit (0) and material (1).
            position: 2,
          }),
          { publish: true },
          { tenant: 'tnt' }
        )
      )
      await waitFor(() => expect(searchParam('categoryId')).toBe('new-id'))
      expect(searchParam('view')).toBe('tree')
    })

    it('adds a classification at the place picked in a node menu', async () => {
      renderTreeView('/?view=tree&categoryId=slim')
      await screen.findByTestId('category-details-panel')

      fireEvent.mouseEnter(treeRow('Slim'))
      fireEvent.click(await screen.findByTestId('category-node-add-slim'))
      fireEvent.click(await screen.findByText('Add below'))

      const panel = await screen.findByTestId('new-category-panel')
      expect(within(panel).getByText('Below Slim')).toBeTruthy()
      fireEvent.change(
        within(screen.getByTestId('category-panel-name')).getAllByRole(
          'textbox'
        )[0],
        { target: { value: 'Regular' } }
      )
      fireEvent.change(inputIn('category-panel-code'), {
        target: { value: 'REGULAR' },
      })
      fireEvent.click(screen.getByTestId('new-category-create'))

      await waitFor(() =>
        expect(createCategoryCall).toHaveBeenCalledWith(
          expect.objectContaining({
            code: 'REGULAR',
            type: 'CLASSIFICATION',
            parentId: 'fit',
            position: 1,
          }),
          { publish: true },
          { tenant: 'tnt' }
        )
      )
      // slim 0 | new | wide 1: no gap, so wide moves down.
      expect(patchCategoryCall).toHaveBeenCalledWith(
        'wide',
        {
          id: 'wide',
          position: 2,
          metadata: { version: 3 },
        },
        { publish: undefined },
        { tenant: 'tnt' }
      )
      await waitFor(() => expect(rebuiltRoots()).toEqual(['fit']))
    })

    it('moves a dragged classification to its new parent and rebuilds the old and the new root', async () => {
      renderTreeView('/?view=tree&categoryId=slim')
      await screen.findByTestId('category-details-panel')

      fireEvent.dragStart(treeRow('Wide'), { dataTransfer: dataTransfer() })
      fireEvent.drop(treeRow('Material'), { dataTransfer: dataTransfer() })

      await waitFor(() =>
        expect(patchCategoryCall).toHaveBeenCalledWith(
          'wide',
          {
            id: 'wide',
            parentId: 'material',
            metadata: { version: 3 },
          },
          { publish: undefined },
          { tenant: 'tnt' }
        )
      )
      await waitFor(() => expect(rebuiltRoots()).toEqual(['fit', 'material']))
    })
  })

  describe('without Categories Manager', () => {
    beforeEach(() => {
      permissions.granted = [EmployeeDomains.CATEGORIES_VIEWER]
    })

    it('keeps create, row edit, row delete, batch delete and the column settings unavailable in the list', async () => {
      renderList()
      await screen.findByText('Slim')

      expect(addButton().disabled).toBe(true)
      expect(rowButton('Slim', 'Delete').disabled).toBe(true)
      expect(rowButton('Slim', 'Edit').disabled).toBe(true)
      select('Slim')
      expect(batchDeleteButton().disabled).toBe(true)

      const panel = await openSettings()
      expect(
        (
          screen.getByTestId(
            'classifications-table-extensions-save'
          ) as HTMLButtonElement
        ).disabled
      ).toBe(true)
      const toggle = within(panel).getByTestId(
        'classifications-table-extensions-toggle-name'
      )
      expect(
        (toggle.querySelector('input') ?? toggle).hasAttribute('disabled')
      ).toBe(true)
    })

    it('still opens a classification on row click', async () => {
      renderList()
      fireEvent.click(await screen.findByText('Slim'))

      expect(screen.getByTestId('location').textContent).toBe('/slim')
    })

    it('keeps drag, create, quick edit and delete unavailable in the tree', async () => {
      renderTreeView('/?view=tree&categoryId=slim')
      await screen.findByTestId('category-details-panel')

      expect(addButton().disabled).toBe(true)
      expect(treeRow('Wide').getAttribute('draggable')).not.toBe('true')
      expect(document.querySelector('.p-treenode-droppoint')).toBeNull()
      expect(
        (screen.getByTestId('category-panel-save') as HTMLButtonElement)
          .disabled
      ).toBe(true)
      expect(
        (screen.getByTestId('category-panel-delete') as HTMLButtonElement)
          .disabled
      ).toBe(true)
      expect(inputIn('category-panel-code').readOnly).toBe(true)
    })
  })
})
