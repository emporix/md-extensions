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
  deleteCategoryCall,
  listCategoriesCall,
  listCategoryParentsCall,
  listCategoryTreesCall,
  rebuildCategoryTreeCall,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import i18n from '../translations/i18n'
import { EmployeeDomains } from '../configs/accessControls'
import { renderAt } from '../test/renderWithRouter'
import CategoriesListPage from './CategoriesList.page'

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
  showToast: vi.fn(),
}))
const permissions = vi.hoisted(() => ({ granted: [] as string[] }))
const tableConfig = vi.hoisted(() => ({
  columns: [] as { key: string; label: string; visible: boolean }[],
  mixins: [] as unknown[],
  // A new array after each save, as the provider reloads the configuration.
  configurations: [] as unknown[],
  fetchTableConfiguration: vi.fn(),
  getTableMixinColumns: vi.fn(),
  updateTableConfiguration: vi.fn(),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listCategoriesCall: vi.fn(),
  deleteCategoryCall: vi.fn(),
  listCategoryParentsCall: vi.fn(),
  rebuildCategoryTreeCall: vi.fn(),
  listCategoryTreesCall: vi.fn(),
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
    tableConfigurations: tableConfig.configurations,
    fetchTableConfiguration: tableConfig.fetchTableConfiguration,
    getTableMixinColumns: tableConfig.getTableMixinColumns,
    updateTableConfiguration: tableConfig.updateTableConfiguration,
    contentLanguage: 'en',
    languages: [{ id: 'en' }],
    currencies: [],
  }),
}))

// The tenant's category mixins offered as extra columns.
vi.mock('../hooks/useMixinColumns', () => ({
  useMixinColumns: () => ({
    mixinColumns: [
      { key: 'seo.title', label: { en: 'SEO title' }, type: 'TEXT' },
    ],
  }),
}))

vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return { ...actual, useToast: () => toast }
})

const category = (id: string, name: string, extra: object = {}) => ({
  id,
  code: id.toUpperCase(),
  localizedName: { en: name },
  localizedSlug: { en: id },
  published: true,
  position: 0,
  validity: {},
  ...extra,
})

const categories = [
  category('shoes', 'Shoes', { parentId: 'clothes' }),
  category('shirts', 'Shirts', { parentId: 'clothes', published: false }),
]

const renderList = (path = '/', options?: Parameters<typeof renderAt>[3]) =>
  renderAt(
    path,
    { list: <CategoriesListPage />, detail: <div /> },
    'tnt',
    options
  )

const table = () => screen.getByTestId('categories-table')

const rowFor = (text: string) => {
  const row = within(table())
    .getAllByRole('row')
    .find((r) => within(r).queryByText(text))
  if (!row) throw new Error(`no row for ${text}`)
  return row
}

const batchDeleteButton = () => {
  const button = screen
    .getAllByRole('button', { name: /^Delete/ })
    .find((b) => !table().contains(b))
  if (!button) throw new Error('no batch delete button')
  return button as HTMLButtonElement
}

const confirm = () =>
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes' })
  )

describe('Categories list', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    permissions.granted = [
      EmployeeDomains.CATEGORIES_VIEWER,
      EmployeeDomains.CATEGORIES_MANAGER,
    ]
    tableConfig.columns = []
    tableConfig.mixins = []
    tableConfig.configurations = []
    tableConfig.fetchTableConfiguration.mockImplementation(
      () => tableConfig.columns
    )
    tableConfig.getTableMixinColumns.mockImplementation(
      () => tableConfig.mixins
    )
    tableConfig.updateTableConfiguration.mockImplementation(
      async (
        _key: string,
        { table }: { table: { columns: never[]; mixins: unknown[] } }
      ) => {
        tableConfig.columns = table.columns
        tableConfig.mixins = table.mixins
        tableConfig.configurations = [{ key: 'ext_categories' }]
      }
    )
    vi.mocked(listCategoriesCall).mockResolvedValue({
      values: categories as never,
      totalRecords: 12,
    })
    vi.mocked(deleteCategoryCall).mockResolvedValue()
    // Both categories hang below the `clothes` root.
    vi.mocked(listCategoryParentsCall).mockResolvedValue({
      values: [{ id: 'clothes' }] as never,
      totalRecords: 1,
    })
    vi.mocked(rebuildCategoryTreeCall).mockResolvedValue({} as never)
    vi.mocked(listCategoryTreesCall).mockResolvedValue([])
  })

  afterEach(() => {
    cleanup()
    window.location.hash = ''
    vi.clearAllMocks()
    vi.mocked(listCategoriesCall).mockReset()
    vi.mocked(deleteCategoryCall).mockReset()
  })

  // Scenario 1
  it('pages through the standard categories, unpublished included, with the MD columns', async () => {
    renderList()

    expect(await screen.findByText('Shoes')).toBeTruthy()
    expect(screen.getByText('Shirts')).toBeTruthy()
    expect(screen.getByText('SHOES')).toBeTruthy()
    for (const header of [
      'Id',
      'Published',
      'Category Name',
      'Code',
      'Slug',
      'Valid from',
      'Valid to',
    ]) {
      expect(within(table()).getAllByText(header).length).toBeGreaterThan(0)
    }
    const pagination = vi.mocked(fromDataTableState).mock.calls[0][0]
    const [params, options] = vi.mocked(listCategoriesCall).mock.calls[0]
    expect(options).toEqual({ tenant: 'tnt' })
    expect(pagination).toMatchObject({ currentPage: 1, rows: 10 })
    // Standard categories only, unpublished ones too, not only roots.
    expect(params).toMatchObject({
      pageNumber: 1,
      pageSize: 10,
      q: `type:${CategoryType.STANDARD}`,
      showUnpublished: true,
    })
    expect(params).not.toHaveProperty('showRoots')
    // The paginator reports the service total, not the rows on the page.
    expect(within(table()).getByText(/12/)).toBeTruthy()
  })

  it('filters by name', async () => {
    renderList()
    await screen.findByText('Shoes')
    const nameFilter = within(table())
      .getAllByRole('textbox')
      .find((input) => input.closest('th'))
    if (!nameFilter) throw new Error('no name filter')

    fireEvent.change(nameFilter, { target: { value: 'sho' } })

    await waitFor(() =>
      expect(vi.mocked(fromDataTableState).mock.lastCall?.[0]).toMatchObject({
        filters: {
          'localizedName.en': { value: 'sho', matchMode: 'contains' },
        },
      })
    )
  })

  // Scenario 2 (a preference saved earlier is honoured)
  it('hides the columns hidden in the ext_categories configuration', async () => {
    tableConfig.columns = [{ key: 'code', label: 'Code', visible: false }]
    renderList()
    await screen.findByText('Shoes')

    expect(tableConfig.fetchTableConfiguration).toHaveBeenCalledWith(
      'ext_categories'
    )
    expect(tableConfig.getTableMixinColumns).toHaveBeenCalledWith(
      'ext_categories'
    )
    expect(screen.queryByText('SHOES')).toBeNull()
    expect(within(table()).queryByText('Code')).toBeNull()
  })

  // Scenario 2
  it('hides a column and adds a mixin column from the table settings', async () => {
    renderList()
    await screen.findByText('Shoes')

    fireEvent.click(screen.getByTestId('categories-table-extensions-open'))
    const panel = await screen.findByTestId('categories-table-extensions-panel')
    fireEvent.click(
      within(panel)
        .getByTestId('categories-table-extensions-toggle-code')
        .querySelector('input') ??
        within(panel).getByTestId('categories-table-extensions-toggle-code')
    )
    fireEvent.click(within(panel).getByRole('combobox'))
    fireEvent.mouseDown(
      await screen.findByRole('option', { name: 'seo.title' })
    )
    expect(await within(panel).findByText('SEO title')).toBeTruthy()
    fireEvent.click(screen.getByTestId('categories-table-extensions-save'))

    await waitFor(() =>
      expect(tableConfig.updateTableConfiguration).toHaveBeenCalledWith(
        'ext_categories',
        {
          table: {
            columns: expect.arrayContaining([
              { key: 'id', label: 'Id', visible: true },
              { key: 'code', label: 'Code', visible: false },
            ]),
            mixins: [
              { key: 'seo.title', label: { en: 'SEO title' }, type: 'TEXT' },
            ],
          },
        }
      )
    )
    await waitFor(() =>
      expect(
        screen.queryByTestId('categories-table-extensions-panel')
      ).toBeNull()
    )
    await waitFor(() => expect(screen.queryByText('SHOES')).toBeNull())
    expect(within(table()).getAllByText('SEO title').length).toBeGreaterThan(0)
  })

  it('keeps the table settings open when saving fails', async () => {
    tableConfig.updateTableConfiguration.mockRejectedValue(new Error('down'))
    renderList()
    await screen.findByText('Shoes')

    fireEvent.click(screen.getByTestId('categories-table-extensions-open'))
    await screen.findByTestId('categories-table-extensions-panel')
    fireEvent.click(screen.getByTestId('categories-table-extensions-save'))

    await waitFor(() =>
      expect(toast.showError).toHaveBeenCalledWith(
        'Failed to save column settings',
        undefined
      )
    )
    expect(screen.getByTestId('categories-table-extensions-panel')).toBeTruthy()
  })

  it('opens a category on row click', async () => {
    renderList()
    fireEvent.click(await screen.findByText('Shoes'))

    expect(screen.getByTestId('location').textContent).toBe('/shoes')
  })

  it('opens the add page from the header button in the list view', async () => {
    renderList()
    await screen.findByText('Shoes')
    fireEvent.click(screen.getByTestId('categories-add'))

    expect(screen.getByTestId('location').textContent).toBe('/add')
  })

  it('keeps the view in the URL when switching to the tree', async () => {
    renderList('/', { hashRouter: true })
    await screen.findByText('Shoes')

    fireEvent.click(screen.getByRole('button', { name: 'Tree' }))

    await waitFor(() =>
      expect(screen.getByTestId('search').textContent).toContain('view=tree')
    )
    expect(await screen.findByTestId('categories-tree')).toBeTruthy()
  })

  // Scenario 9 (COP-7480): the service keeps the tree a category had as a
  // root after it got a parent.
  it('shows a category once in the tree when the service still lists its old root tree', async () => {
    const node = (id: string, position: number, subcategories: object[]) => ({
      id,
      position,
      published: true,
      localizedName: { en: id.charAt(0).toUpperCase() + id.slice(1) },
      subcategories,
    })
    vi.mocked(listCategoryTreesCall).mockResolvedValue([
      node('clothes', 0, [node('shoes', 0, [node('boots', 0, [])])]),
      node('food', 1, []),
      // `shoes` was a root before it got the parent `clothes`.
      node('shoes', 4, [node('boots', 0, [])]),
    ] as never)
    renderList('/?view=tree&categoryId=shoes', { hashRouter: true })

    await screen.findByText('Food')
    const tree = screen.getByTestId('categories-tree')
    const topLevel = [
      ...tree.querySelectorAll(
        '.p-tree-container > .p-treenode > .p-treenode-content'
      ),
    ].map((treeNode) => treeNode.textContent?.trim())
    expect(topLevel).toEqual(['Clothes', 'Food'])
    // The selected category is revealed under its parent, once.
    expect(await within(tree).findAllByText('Shoes')).toHaveLength(1)
  })

  // Scenario 8 (COP-7480): `validityFrom` / `validityTo` are not Category
  // Service fields; a filter on them matched nothing.
  describe('validity filters', () => {
    const calendarInputs = () =>
      [
        ...table().querySelectorAll<HTMLInputElement>(
          'thead .p-calendar input'
        ),
      ].slice(0, 2)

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

    /** A day of the month the calendar opens on, as its local midnight. */
    const dayOfShownMonth = (day: number) => {
      const today = new Date()
      return new Date(today.getFullYear(), today.getMonth(), day).toISOString()
    }

    const lastFilters = () =>
      (vi.mocked(fromDataTableState).mock.lastCall?.[0]?.filters ??
        {}) as Record<string, { value: unknown; matchMode?: string }>

    it('filters the validity dates on the fields the service knows', async () => {
      renderList()
      await screen.findByText('Shoes')

      await waitFor(() =>
        expect(Object.keys(lastFilters())).toEqual(
          expect.arrayContaining(['validity.from', 'validity.to'])
        )
      )
      expect(lastFilters()).not.toHaveProperty('validityFrom')
      expect(lastFilters()).not.toHaveProperty('validityTo')
    })

    // Valid from and Valid to are the two ends of one range: Valid from is the
    // picked day on (gte), Valid to up to the end of the picked day (lte)
    it('sends the day picked in Valid from as gte and in Valid to as lte', async () => {
      renderList()
      await screen.findByText('Shoes')
      const [validFrom, validTo] = calendarInputs()

      await pickDays(validFrom, ['11'])
      await waitFor(() =>
        expect(lastFilters()['validity.from']).toMatchObject({
          value: dayOfShownMonth(11),
          matchMode: 'gte',
        })
      )

      await pickDays(validTo, ['17'])
      await waitFor(() =>
        expect(lastFilters()['validity.to']).toMatchObject({
          value: dayOfShownMonth(17),
          matchMode: 'lte',
        })
      )
      expect(lastFilters()['validity.from']).toMatchObject({
        value: dayOfShownMonth(11),
        matchMode: 'gte',
      })
    })
  })

  // COP-7488 / COP-7332: the host passes the content language as the tenant
  // configuration spells it (`de-at`), the service stores BCP-47 keys (`de-AT`).
  describe('content language', () => {
    const regional = [
      category('shoes', 'Shoes', {
        localizedName: { en: 'Shoes', 'de-AT': 'Schuhe' },
      }),
      category('shirts', 'Shirts'),
      category('blank', 'Blank', { localizedName: {} }),
    ]

    const header = (text: string) => {
      const cell = within(table())
        .getAllByRole('columnheader')
        .find((th) => th.textContent?.includes(text))
      if (!cell) throw new Error(`no ${text} header`)
      return cell
    }

    const nameCell = (rowIndex: number) => {
      const column = within(table())
        .getAllByRole('columnheader')
        .findIndex((th) => th.textContent?.includes('Category Name'))
      const rows = within(table()).getAllByRole('row').slice(-regional.length)
      return rows[rowIndex].querySelectorAll('td')[column]
    }

    const lastQuery = () => vi.mocked(fromDataTableState).mock.lastCall?.[0]

    beforeEach(() => {
      vi.mocked(listCategoriesCall).mockResolvedValue({
        values: regional as never,
        totalRecords: regional.length,
      })
    })

    // Scenario 1
    it('shows the name saved under de-AT when the content language is de-at', async () => {
      renderList('/', { contentLanguage: 'de-at' })

      expect(await screen.findByText('Schuhe')).toBeTruthy()
    })

    // Scenario 1
    it('labels tree nodes with the name saved under de-AT', async () => {
      vi.mocked(listCategoryTreesCall).mockResolvedValue([
        {
          id: 'clothes',
          position: 0,
          published: true,
          localizedName: { en: 'Clothes', 'de-AT': 'Kleidung' },
          subcategories: [],
        },
      ] as never)
      renderList('/?view=tree', { hashRouter: true, contentLanguage: 'de-at' })

      expect(await screen.findByText('Kleidung')).toBeTruthy()
    })

    // The filter input of the column whose header reads `text`
    const filterFor = (text: string) => {
      const [titles, filterRow] = [...table().querySelectorAll('thead tr')]
      const index = [...titles.querySelectorAll('th')].findIndex((th) =>
        th.textContent?.includes(text)
      )
      const input = (filterRow ?? titles)
        .querySelectorAll('th')
        [index]?.querySelector('input')
      if (!input) throw new Error(`no ${text} filter`)
      return input
    }

    // Scenario 2: no other language stands in for a missing name
    it('shows -- for a row without a name in the content language', async () => {
      renderList('/', { contentLanguage: 'de-at' })
      await screen.findByText('Schuhe')

      expect(nameCell(1).textContent).toBe('--')
      expect(nameCell(2).textContent).toBe('--')
    })

    // Scenario 2
    it('labels a tree node without a name in the content language --', async () => {
      vi.mocked(listCategoryTreesCall).mockResolvedValue([
        {
          id: 'clothes',
          position: 0,
          published: true,
          localizedName: { en: 'Clothes', 'de-AT': 'Kleidung' },
          subcategories: [],
        },
        {
          id: 'food',
          position: 1,
          published: true,
          localizedName: { en: 'Food' },
          subcategories: [],
        },
      ] as never)
      renderList('/?view=tree', { hashRouter: true, contentLanguage: 'de-at' })
      await screen.findByText('Kleidung')

      const labels = [...document.querySelectorAll('.p-treenode-label')].map(
        (label) => label.textContent?.trim()
      )
      expect(labels).toEqual(['Kleidung', '--'])
    })

    // Scenario 2: the Name and Slug filters match the values the list shows
    it('filters by the name and the slug in the content language', async () => {
      renderList('/', { contentLanguage: 'de-at' })
      await screen.findByText('Schuhe')

      fireEvent.change(filterFor('Category Name'), { target: { value: 'sch' } })
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          filters: {
            'localizedName.de-AT': { value: 'sch', matchMode: 'contains' },
          },
        })
      )

      fireEvent.change(filterFor('Slug'), { target: { value: 'schu' } })
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          filters: {
            'localizedSlug.de-AT': { value: 'schu', matchMode: 'contains' },
          },
        })
      )
      expect(lastQuery()?.filters).not.toHaveProperty('localizedName')
      expect(lastQuery()?.filters).not.toHaveProperty('localizedSlug')
    })

    // Scenario 4
    it('sorts by the name and the slug in the content language', async () => {
      renderList('/', { contentLanguage: 'de-at' })
      await screen.findByText('Schuhe')

      fireEvent.click(header('Category Name'))
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          sortField: 'localizedName.de-AT',
          sortOrder: 1,
        })
      )

      fireEvent.click(header('Slug'))
      await waitFor(() =>
        expect(lastQuery()).toMatchObject({
          sortField: 'localizedSlug.de-AT',
          sortOrder: 1,
        })
      )
    })
  })

  // The list opens newest first, and the click after Z–A returns to that order
  describe('sort order', () => {
    const lastQuery = () => vi.mocked(fromDataTableState).mock.lastCall?.[0]

    const nameHeader = () => {
      const cell = within(table())
        .getAllByRole('columnheader')
        .find((th) => th.textContent?.includes('Category Name'))
      if (!cell) throw new Error('no Category Name header')
      return cell
    }

    it('opens with the newest categories first', async () => {
      renderList()
      await screen.findByText('Shoes')

      expect(vi.mocked(fromDataTableState).mock.calls[0]?.[0]).toMatchObject({
        sortField: 'metadata.createdAt',
        sortOrder: -1,
      })
    })

    it('returns to newest first on the third click of a sorted column', async () => {
      renderList()
      await screen.findByText('Shoes')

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

  // Scenario 10
  it('deletes one category with its subcategories and rebuilds its root', async () => {
    renderList()
    await screen.findByText('Shoes')

    fireEvent.click(
      within(rowFor('Shoes')).getByRole('button', { name: 'Delete' })
    )
    confirm()

    await waitFor(() =>
      expect(toast.showSuccess).toHaveBeenCalledWith('1 categories(s) deleted')
    )
    expect(deleteCategoryCall).toHaveBeenCalledWith(
      'shoes',
      { withSubcategories: true },
      { tenant: 'tnt' }
    )
    expect(listCategoryParentsCall).toHaveBeenCalledWith(
      'shoes',
      { showUnpublished: true },
      { tenant: 'tnt' }
    )
    expect(rebuildCategoryTreeCall).toHaveBeenCalledWith(
      'clothes',
      { showUnpublished: true },
      { tenant: 'tnt' }
    )
    await waitFor(() => expect(listCategoriesCall).toHaveBeenCalledTimes(2))
  })

  it('bulk deletes the selected categories', async () => {
    renderList()
    await screen.findByText('Shoes')
    fireEvent.click(within(rowFor('Shoes')).getByRole('checkbox'))
    fireEvent.click(within(rowFor('Shirts')).getByRole('checkbox'))
    expect(batchDeleteButton().textContent).toBe('Delete (2)')

    fireEvent.click(batchDeleteButton())
    confirm()

    await waitFor(() =>
      expect(toast.showSuccess).toHaveBeenCalledWith('2 categories(s) deleted')
    )
    expect(deleteCategoryCall).toHaveBeenCalledWith(
      'shoes',
      { withSubcategories: true },
      { tenant: 'tnt' }
    )
    expect(deleteCategoryCall).toHaveBeenCalledWith(
      'shirts',
      { withSubcategories: true },
      { tenant: 'tnt' }
    )
    // One rebuild for the shared root.
    expect(rebuildCategoryTreeCall).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(batchDeleteButton().textContent).toBe('Delete'))
  })

  it('names the category that could not be deleted in one error toast', async () => {
    vi.mocked(deleteCategoryCall).mockImplementation(async (id) => {
      if (id === 'shirts') throw new Error('in use')
    })
    renderList()
    await screen.findByText('Shoes')
    fireEvent.click(within(rowFor('Shoes')).getByRole('checkbox'))
    fireEvent.click(within(rowFor('Shirts')).getByRole('checkbox'))
    fireEvent.click(batchDeleteButton())
    confirm()

    await waitFor(() =>
      expect(toast.showError).toHaveBeenCalledWith(
        'Failed to delete category Shirts'
      )
    )
    expect(toast.showSuccess).not.toHaveBeenCalled()
    // The failed category stays selected.
    await waitFor(() =>
      expect(batchDeleteButton().textContent).toBe('Delete (1)')
    )
  })

  // Requirement 11
  it('keeps add, row delete and batch delete unavailable for a viewer', async () => {
    permissions.granted = [EmployeeDomains.CATEGORIES_VIEWER]
    renderList()
    await screen.findByText('Shoes')

    expect(
      (screen.getByTestId('categories-add') as HTMLButtonElement).disabled
    ).toBe(true)
    expect(
      (
        within(rowFor('Shoes')).getByRole('button', {
          name: 'Delete',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true)
    expect(batchDeleteButton().disabled).toBe(true)

    fireEvent.click(screen.getByTestId('categories-table-extensions-open'))
    await screen.findByTestId('categories-table-extensions-panel')
    expect(
      (
        screen.getByTestId(
          'categories-table-extensions-save'
        ) as HTMLButtonElement
      ).disabled
    ).toBe(true)
  })
})
