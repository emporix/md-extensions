/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import i18n from '../translations/i18n'
import { EmployeeDomains } from '../configs/accessControls'
import { renderAt } from '../test/renderWithRouter'
import CatalogPage from './Catalog.page'

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}))
const permissions = vi.hoisted(() => ({ granted: [] as string[] }))
const sites = vi.hoisted(() => ({
  sites: [
    { code: 'main', name: 'Main site' },
    { code: 'de', name: 'German site' },
  ],
}))

const mixinsForm = vi.hoisted(() => ({
  loadMixins: vi.fn(),
  onEdit: undefined as
    | ((
        data: Record<string, unknown>,
        metadata: { key: string; url: string }
      ) => Promise<void>)
    | undefined,
  type: undefined as string | undefined,
  managerPermissions: undefined as boolean | undefined,
}))

// The mixins engine is copied from the categories remote with its own tests;
// here it only reports what the page hands it and shows two tabs.
vi.mock('../components/mixins/useMixinsForm', () => ({
  MIXINS_LOADING_TAB_ID: 'mixins-loading',
  default: (props: {
    type: string
    onEdit: typeof mixinsForm.onEdit
    managerPermissions?: boolean
  }) => {
    mixinsForm.onEdit = props.onEdit
    mixinsForm.type = props.type
    mixinsForm.managerPermissions = props.managerPermissions
    return {
      loadMixins: mixinsForm.loadMixins,
      isMixinsLoading: false,
      mixinsTabs: [
        { id: 'erp', label: 'ERP', content: <div>erp form</div> },
        { id: 'provenance', label: 'Provenance', content: <div>ai</div> },
      ],
    }
  },
}))

const catalogsApi = vi.hoisted(() => ({
  getCatalog: vi.fn(),
  createCatalog: vi.fn(),
  updateCatalog: vi.fn(),
}))

// The page's view of the API: the hook bound to the host tenant, which the
// mock passes first so the tests can check it. The hook's own test covers
// the calls behind it.
vi.mock('../hooks/api/catalogs', async () => {
  const { useMemo } = await vi.importActual<typeof import('react')>('react')
  const { useDashboardContext } = await vi.importActual<
    typeof import('../context/Dashboard.context')
  >('../context/Dashboard.context')
  return {
    useCatalogsApi: () => {
      const { tenant } = useDashboardContext()
      return useMemo(
        () => ({
          getCatalog: (arg: unknown) => catalogsApi.getCatalog(tenant, arg),
          createCatalog: (arg: unknown) =>
            catalogsApi.createCatalog(tenant, arg),
          updateCatalog: (arg: unknown) =>
            catalogsApi.updateCatalog(tenant, arg),
        }),
        [tenant]
      )
    },
  }
})

vi.mock('../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: (domain: string) => permissions.granted.includes(domain),
  }),
}))

vi.mock('../context/ConfigurationProvider', () => ({
  useConfiguration: () => ({ languages: [{ id: 'en' }, { id: 'de' }] }),
}))

vi.mock('../context/SitesProvider', () => ({
  useSites: () => sites,
}))

// The categories selector pages through the Category Service on its own;
// here it only shows what the page hands it and reports a pick.
vi.mock('../components/shared/CategoriesSelector', () => ({
  default: (props: {
    value?: string[]
    canManage?: boolean
    onChange: (ids: string[]) => void
  }) => (
    <div data-testid="categories-selector">
      <span data-testid="categories-value">
        {(props.value ?? []).join(',')}
      </span>
      <button
        type="button"
        disabled={!props.canManage}
        onClick={() => props.onChange([...(props.value ?? []), 'cat-new'])}
        data-testid="categories-add"
      >
        add
      </button>
    </div>
  ),
}))

vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return { ...actual, useToast: () => toast }
})

const loaded = {
  id: 'summer',
  code: 'summer-code',
  name: { en: 'Summer' },
  description: { en: 'Summer goods' },
  status: 'visible',
  categoryIds: ['cat-1'],
  publishedSites: ['main'],
  visibility: {
    visible: true,
    from: '2026-06-01T08:00:00.000Z',
    to: '2026-08-31T20:00:00.000Z',
  },
  metadata: {
    version: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-05-01T00:00:00.000Z',
  },
}

const allRights = [
  EmployeeDomains.CATALOGS_VIEWER,
  EmployeeDomains.CATALOGS_MANAGER,
  EmployeeDomains.CATEGORIES_VIEWER,
  EmployeeDomains.CATEGORIES_MANAGER,
]

const renderDetail = (path: string, tenant = 'tenant-a') =>
  renderAt(path, { list: <div>list</div>, detail: <CatalogPage /> }, tenant)

const inputIn = (testId: string) => {
  const input = screen.getByTestId(testId).querySelector('input')
  if (!input) throw new Error(`no input in ${testId}`)
  return input
}
const saveButton = () => screen.getByTestId('catalog-save') as HTMLButtonElement
const discardButton = () =>
  screen.getByTestId('catalog-discard') as HTMLButtonElement
const idInput = () => inputIn('catalog-id')
const nameInput = () => inputIn('catalog-name')
const descriptionInput = () => inputIn('catalog-description')
const visibleCheckbox = () =>
  document.getElementById('catalog-visible') as HTMLInputElement

const type = (element: Element, value: string) =>
  fireEvent.change(element, { target: { value } })

const TAB_IDS = {
  Details: 'details',
  Categories: 'categories',
  Published: 'published',
  Visibility: 'validity',
} as const

const openTab = (label: keyof typeof TAB_IDS) =>
  fireEvent.click(screen.getByTestId(`catalog-tabs-tab-${TAB_IDS[label]}`))

describe('Catalog add / edit', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    window.location.hash = ''
    permissions.granted = [...allRights]
    vi.mocked(catalogsApi.getCatalog).mockResolvedValue(
      structuredClone(loaded) as never
    )
    vi.mocked(catalogsApi.createCatalog).mockResolvedValue('new-id')
    vi.mocked(catalogsApi.updateCatalog).mockResolvedValue(true)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('opens a catalog on the Details tab with its values and the id read-only', async () => {
    renderDetail('/summer')

    await waitFor(() => expect(idInput().value).toBe('summer'))
    expect(catalogsApi.getCatalog).toHaveBeenCalledWith('tenant-a', 'summer')
    expect(nameInput().value).toBe('Summer')
    expect(descriptionInput().value).toBe('Summer goods')
    expect(idInput().disabled).toBe(true)
    expect(nameInput().disabled).toBe(false)
    expect(screen.getByTestId('catalog-tabs-tab-details').textContent).toBe(
      'Details'
    )
    expect(
      screen.getByTestId('catalog-tabs-panel-details').hasAttribute('hidden')
    ).toBe(false)
    expect(
      screen.getByTestId('catalog-tabs-panel-validity').hasAttribute('hidden')
    ).toBe(true)
  })

  it('creates a catalog that starts not visible and opens its edit page', async () => {
    renderDetail('/add')

    openTab('Visibility')
    expect(visibleCheckbox().checked).toBe(false)
    openTab('Details')
    type(idInput(), 'autumn')
    type(nameInput(), 'Autumn')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() =>
      expect(screen.getByTestId('location').textContent).toBe('/new-id')
    )
    expect(catalogsApi.createCatalog).toHaveBeenCalledWith('tenant-a', {
      id: 'autumn',
      name: { en: 'Autumn' },
      description: {},
      categoryIds: [],
      publishedSites: [],
      visibility: { visible: false },
    })
    expect(toast.showSuccess).toHaveBeenCalledWith(
      'Successfully created catalog.'
    )
  })

  it('leaves the id out of a new catalog when none is entered', async () => {
    renderDetail('/add')

    type(nameInput(), 'Autumn')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() => expect(catalogsApi.createCatalog).toHaveBeenCalled())
    expect(
      vi.mocked(catalogsApi.createCatalog).mock.calls[0][1]
    ).not.toHaveProperty('id')
  })

  it('keeps save disabled until a name exists in one language', async () => {
    renderDetail('/add')

    type(idInput(), 'autumn')
    await waitFor(() => expect(discardButton().disabled).toBe(false))
    expect(saveButton().disabled).toBe(true)

    type(nameInput(), '  ')
    await waitFor(() => expect(discardButton().disabled).toBe(false))
    expect(saveButton().disabled).toBe(true)

    type(nameInput(), 'Autumn')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
  })

  it('shows the generic error and keeps the values when create fails', async () => {
    vi.mocked(catalogsApi.createCatalog).mockRejectedValue(
      new Error('conflict')
    )
    renderDetail('/add')

    type(idInput(), 'autumn')
    type(nameInput(), 'Autumn')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() =>
      expect(toast.showError).toHaveBeenCalledWith(
        'Something went wrong. Check form data or try later.',
        undefined
      )
    )
    expect(screen.getByTestId('location').textContent).toBe('/add')
    expect(idInput().value).toBe('autumn')
    expect(nameInput().value).toBe('Autumn')
  })

  it('shows the generic error and keeps the values when an update fails', async () => {
    vi.mocked(catalogsApi.updateCatalog).mockRejectedValue(new Error('stale'))
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))

    type(nameInput(), 'Summer sale')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() =>
      expect(toast.showError).toHaveBeenCalledWith(
        'Something went wrong. Check form data or try later.',
        undefined
      )
    )
    expect(nameInput().value).toBe('Summer sale')
  })

  it('updates the catalog with the changes of every tab and reloads it', async () => {
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))

    type(nameInput(), 'Summer sale')
    type(descriptionInput(), 'Sale goods')
    openTab('Categories')
    fireEvent.click(screen.getByTestId('categories-add'))
    openTab('Published')
    fireEvent.click(screen.getByTestId('catalog-sites-control'))
    // CL options select on mousedown.
    fireEvent.mouseDown(await screen.findByText('German site'))
    openTab('Visibility')
    fireEvent.click(visibleCheckbox())

    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() =>
      expect(toast.showSuccess).toHaveBeenCalledWith(
        'Successfully updated catalog.'
      )
    )
    expect(catalogsApi.updateCatalog).toHaveBeenCalledWith('tenant-a', {
      ...loaded,
      name: { en: 'Summer sale' },
      description: { en: 'Sale goods' },
      categoryIds: ['cat-1', 'cat-new'],
      publishedSites: ['main', 'de'],
      visibility: { ...loaded.visibility, visible: false },
    })
    await waitFor(() => expect(catalogsApi.getCatalog).toHaveBeenCalledTimes(2))
  })

  it('sends the loaded mixins and metadata.mixins to updateCatalog', async () => {
    const mixins = { aiProvenance: { source: 'ai', model: 'm1' } }
    const metadataMixins = {
      aiProvenance: 'https://example.test/ai-provenance.json',
    }
    vi.mocked(catalogsApi.getCatalog).mockResolvedValue(
      structuredClone({
        ...loaded,
        mixins,
        metadata: { ...loaded.metadata, mixins: metadataMixins },
      }) as never
    )
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))

    type(nameInput(), 'Summer sale')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() => expect(catalogsApi.updateCatalog).toHaveBeenCalled())
    const body = vi.mocked(catalogsApi.updateCatalog).mock.calls[0][1]
    expect(body.name).toEqual({ en: 'Summer sale' })
    expect(body.mixins).toEqual(mixins)
    expect(body.metadata.mixins).toEqual(metadataMixins)
  })

  it('shows the stored visibility dates and sends them back unchanged', async () => {
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))

    openTab('Visibility')
    expect(inputIn('catalog-visible-from').value).not.toBe('')
    expect(inputIn('catalog-visible-to').value).not.toBe('')

    type(nameInput(), 'Summer sale')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() => expect(catalogsApi.updateCatalog).toHaveBeenCalled())
    expect(
      vi.mocked(catalogsApi.updateCatalog).mock.calls[0][1].visibility
    ).toEqual(loaded.visibility)
  })

  it('shows empty date pickers and sends no date for a catalog without visibility dates', async () => {
    vi.mocked(catalogsApi.getCatalog).mockResolvedValue({
      ...structuredClone(loaded),
      visibility: { visible: true },
    } as never)
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))

    openTab('Visibility')
    expect(inputIn('catalog-visible-from').value).toBe('')
    expect(inputIn('catalog-visible-to').value).toBe('')

    openTab('Details')
    type(nameInput(), 'Summer sale')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() => expect(catalogsApi.updateCatalog).toHaveBeenCalled())
    expect(
      vi.mocked(catalogsApi.updateCatalog).mock.calls[0][1].visibility
    ).toEqual({
      visible: true,
    })
  })

  it('returns the form to the loaded values on discard', async () => {
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))

    type(nameInput(), 'Other')
    await waitFor(() => expect(discardButton().disabled).toBe(false))
    fireEvent.click(discardButton())

    await waitFor(() => expect(nameInput().value).toBe('Summer'))
    expect(saveButton().disabled).toBe(true)
    expect(discardButton().disabled).toBe(true)
  })

  it('makes the form read-only for a catalogs viewer', async () => {
    permissions.granted = [
      EmployeeDomains.CATALOGS_VIEWER,
      EmployeeDomains.CATEGORIES_VIEWER,
      EmployeeDomains.CATEGORIES_MANAGER,
    ]
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))

    expect(nameInput().disabled).toBe(true)
    expect(descriptionInput().disabled).toBe(true)
    expect(saveButton().disabled).toBe(true)
    expect(discardButton().disabled).toBe(true)
    openTab('Categories')
    expect(
      (screen.getByTestId('categories-add') as HTMLButtonElement).disabled
    ).toBe(true)
    openTab('Published')
    expect(
      screen.getByTestId('catalog-sites-control').getAttribute('aria-disabled')
    ).toBe('true')
    openTab('Visibility')
    expect(visibleCheckbox().disabled).toBe(true)
  })

  it('hides the categories and disables the sites without Categories Viewer', async () => {
    permissions.granted = [
      EmployeeDomains.CATALOGS_VIEWER,
      EmployeeDomains.CATALOGS_MANAGER,
    ]
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))

    openTab('Categories')
    expect(screen.getByTestId('categories-value').textContent).toBe('')
    openTab('Published')
    expect(
      screen.getByTestId('catalog-sites-control').getAttribute('aria-disabled')
    ).toBe('true')
    expect(screen.queryByText('Main site')).toBeNull()
  })

  it('does not let a catalogs manager change categories without Categories Manager', async () => {
    permissions.granted = [
      EmployeeDomains.CATALOGS_VIEWER,
      EmployeeDomains.CATALOGS_MANAGER,
      EmployeeDomains.CATEGORIES_VIEWER,
    ]
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))

    openTab('Categories')
    expect(screen.getByTestId('categories-value').textContent).toBe('cat-1')
    expect(
      (screen.getByTestId('categories-add') as HTMLButtonElement).disabled
    ).toBe(true)
  })

  it('goes back to the list with a translated error when the catalog cannot be loaded', async () => {
    vi.mocked(catalogsApi.getCatalog).mockRejectedValue({
      response: { status: 404 },
    })
    renderDetail('/missing')

    await waitFor(() =>
      expect(screen.getByTestId('location').textContent).toBe('/')
    )
    expect(toast.showError).toHaveBeenCalledWith(
      'Catalog could not be loaded',
      undefined
    )
  })

  it('loads a catalog whose id needs URL encoding and keeps the id in the update body', async () => {
    vi.mocked(catalogsApi.getCatalog).mockResolvedValue({
      ...structuredClone(loaded),
      id: 'a/b',
    } as never)
    renderDetail('/a%2Fb')

    await waitFor(() => expect(idInput().value).toBe('a/b'))
    expect(catalogsApi.getCatalog).toHaveBeenCalledWith('tenant-a', 'a/b')

    type(nameInput(), 'Slash')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() =>
      expect(catalogsApi.updateCatalog).toHaveBeenCalledWith(
        'tenant-a',
        expect.objectContaining({ id: 'a/b' })
      )
    )
  })

  it.each(['/summer', '/add'])(
    'returns to the list when the host switches tenant on %s',
    async (path) => {
      const { switchTenant } = renderDetail(path, 'tenant-a')
      await waitFor(() =>
        expect(screen.getByTestId('location').textContent).toBe(path)
      )

      vi.mocked(catalogsApi.getCatalog).mockRejectedValue({
        response: { status: 404 },
      })
      switchTenant('tenant-b')

      await waitFor(() =>
        expect(screen.getByTestId('location').textContent).toBe('/')
      )
      expect(catalogsApi.getCatalog).not.toHaveBeenCalledWith(
        'tenant-b',
        'summer'
      )
      expect(toast.showError).not.toHaveBeenCalled()
    }
  )
})

describe('Catalog mixin tabs', () => {
  const ERP_V1 =
    'https://res.cloudinary.com/saas-ag/raw/upload/schemata2/tenant-a/erp_v1.json'
  const ERP_V2 =
    'https://res.cloudinary.com/saas-ag/raw/upload/schemata2/tenant-a/erp_v2.json'
  const PROVENANCE =
    'https://res.cloudinary.com/saas-ag/raw/upload/provenance_lswyqe.json'
  const withMixins = {
    ...loaded,
    mixins: {
      erp: { code: 'S-1', note: 'old note' },
      provenance: { entries: [{ agent: 'catalog-agent' }] },
    },
    metadata: {
      ...loaded.metadata,
      mixins: { erp: ERP_V1, provenance: PROVENANCE },
    },
  }
  const savedOnce = {
    ...withMixins,
    mixins: { ...withMixins.mixins, erp: { code: 'S-2' } },
    metadata: {
      ...withMixins.metadata,
      version: 4,
      mixins: { erp: ERP_V2, provenance: PROVENANCE },
    },
  }

  const tabIds = () =>
    screen
      .getAllByTestId(/^catalog-tabs-tab-/)
      .map((tab) =>
        tab.getAttribute('data-testid')?.replace('catalog-tabs-tab-', '')
      )

  const openSummer = async () => {
    renderDetail('/summer')
    await waitFor(() => expect(nameInput().value).toBe('Summer'))
    await waitFor(() => expect(mixinsForm.loadMixins).toHaveBeenCalled())
  }

  beforeEach(async () => {
    await i18n.changeLanguage('en')
    window.location.hash = ''
    permissions.granted = [...allRights]
    vi.mocked(catalogsApi.getCatalog).mockReset()
    vi.mocked(catalogsApi.getCatalog)
      .mockResolvedValueOnce(structuredClone(withMixins) as never)
      .mockResolvedValue(structuredClone(savedOnce) as never)
    vi.mocked(catalogsApi.updateCatalog).mockResolvedValue(true)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows one tab per mixin after the fixed tabs and loads them from the catalog', async () => {
    await openSummer()

    expect(tabIds()).toEqual([
      'details',
      'categories',
      'published',
      'validity',
      'erp',
      'provenance',
    ])
    expect(mixinsForm.type).toBe('CATALOG')
    expect(mixinsForm.loadMixins).toHaveBeenCalledWith(
      { erp: ERP_V1, provenance: PROVENANCE },
      withMixins.mixins
    )
  })

  it('shows no mixin tab on the add page', async () => {
    renderDetail('/add')
    await waitFor(() => expect(idInput().disabled).toBe(false))

    expect(tabIds()).toEqual(['details', 'categories', 'published', 'validity'])
    expect(mixinsForm.loadMixins).not.toHaveBeenCalled()
  })

  it('saves a mixin tab as the whole mixin and keeps the other mixins and fields', async () => {
    await openSummer()

    await mixinsForm.onEdit?.({ code: 'S-2' }, { key: 'erp', url: ERP_V2 })

    expect(catalogsApi.updateCatalog).toHaveBeenCalledWith('tenant-a', {
      ...withMixins,
      mixins: {
        erp: { code: 'S-2' },
        provenance: withMixins.mixins.provenance,
      },
      metadata: {
        ...withMixins.metadata,
        mixins: { erp: ERP_V2, provenance: PROVENANCE },
      },
    })
    expect(toast.showSuccess).toHaveBeenCalledWith(
      'Successfully updated catalog.'
    )
    // The saved catalog is loaded again and the tabs follow its mixins.
    await waitFor(() => expect(catalogsApi.getCatalog).toHaveBeenCalledTimes(2))
    await waitFor(() =>
      expect(mixinsForm.loadMixins).toHaveBeenLastCalledWith(
        savedOnce.metadata.mixins,
        savedOnce.mixins
      )
    )
  })

  it('drops a field cleared in a mixin tab from the saved catalog', async () => {
    await openSummer()

    await mixinsForm.onEdit?.({ code: 'S-1' }, { key: 'erp', url: ERP_V1 })

    const body = vi.mocked(catalogsApi.updateCatalog).mock.calls[0][1]
    expect(body.mixins?.erp).toEqual({ code: 'S-1' })
    expect(body.mixins?.erp).not.toHaveProperty('note')
  })

  it('makes the mixin tabs read-only for a catalogs viewer', async () => {
    permissions.granted = [EmployeeDomains.CATALOGS_VIEWER]
    await openSummer()

    expect(mixinsForm.managerPermissions).toBe(false)
  })

  it('lets a catalogs manager edit the mixin tabs', async () => {
    await openSummer()

    expect(mixinsForm.managerPermissions).toBe(true)
  })

  it('keeps the mixins and the mixin tabs when the catalog form is saved', async () => {
    vi.mocked(catalogsApi.getCatalog).mockReset()
    vi.mocked(catalogsApi.getCatalog).mockResolvedValue(
      structuredClone(withMixins) as never
    )
    await openSummer()

    type(nameInput(), 'Summer sale')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() => expect(catalogsApi.getCatalog).toHaveBeenCalledTimes(2))
    const body = vi.mocked(catalogsApi.updateCatalog).mock.calls[0][1]
    expect(body.mixins).toEqual(withMixins.mixins)
    expect(body.metadata.mixins).toEqual(withMixins.metadata.mixins)
    // Same mixins after the reload: the tabs are not reloaded, so unsaved
    // edits in a mixin tab stay.
    expect(mixinsForm.loadMixins).toHaveBeenCalledTimes(1)
  })

  it('saves the catalog form after a mixin tab save with the new mixin and version', async () => {
    await openSummer()

    await mixinsForm.onEdit?.({ code: 'S-2' }, { key: 'erp', url: ERP_V2 })
    await waitFor(() => expect(catalogsApi.getCatalog).toHaveBeenCalledTimes(2))

    type(nameInput(), 'Summer sale')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() =>
      expect(catalogsApi.updateCatalog).toHaveBeenCalledTimes(2)
    )
    const body = vi.mocked(catalogsApi.updateCatalog).mock.calls[1][1]
    expect(body.name).toEqual({ en: 'Summer sale' })
    expect(body.mixins).toEqual(savedOnce.mixins)
    expect(body.metadata.mixins).toEqual(savedOnce.metadata.mixins)
    expect(body.metadata.version).toBe(4)
  })

  it('keeps unsaved catalog form edits when a mixin tab is saved', async () => {
    await openSummer()
    type(nameInput(), 'Summer sale')

    await mixinsForm.onEdit?.({ code: 'S-2' }, { key: 'erp', url: ERP_V2 })
    await waitFor(() => expect(catalogsApi.getCatalog).toHaveBeenCalledTimes(2))

    expect(nameInput().value).toBe('Summer sale')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    // The tab save sent the loaded name, not the unsaved one.
    expect(vi.mocked(catalogsApi.updateCatalog).mock.calls[0][1].name).toEqual({
      en: 'Summer',
    })
  })

  it('shows an error and changes nothing when a mixin tab save fails', async () => {
    vi.mocked(catalogsApi.updateCatalog).mockRejectedValueOnce(
      new Error('boom')
    )
    await openSummer()

    await mixinsForm.onEdit?.({ code: 'S-2' }, { key: 'erp', url: ERP_V2 })

    expect(toast.showError).toHaveBeenCalledWith(
      'Something went wrong. Check form data or try later.',
      undefined
    )
    expect(toast.showSuccess).not.toHaveBeenCalled()
    expect(catalogsApi.getCatalog).toHaveBeenCalledTimes(1)
    expect(mixinsForm.loadMixins).toHaveBeenCalledTimes(1)

    type(nameInput(), 'Summer sale')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())
    await waitFor(() =>
      expect(catalogsApi.updateCatalog).toHaveBeenCalledTimes(2)
    )
    expect(
      vi.mocked(catalogsApi.updateCatalog).mock.calls[1][1].mixins
    ).toEqual(withMixins.mixins)
  })
})
