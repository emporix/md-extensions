/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import i18n from '../translations/i18n'
import { EmployeeDomains } from '../configs/accessControls'
import { RefreshValuesProvider } from '../context/RefreshValuesProvider'
import { OverlayPositions } from '../models/Label.model'
import LabelPage from './Label.page'

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}))

const permissions = vi.hoisted(() => ({ granted: [] as string[] }))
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

const labelsApi = vi.hoisted(() => ({
  getLabel: vi.fn(),
  updateLabel: vi.fn(),
  createLabel: vi.fn(),
}))

vi.mock('../hooks/api/labels', () => ({ useLabelsApi: () => labelsApi }))

vi.mock('../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: (domain: string) => permissions.granted.includes(domain),
  }),
}))

vi.mock('../hooks/api/mediaAssets', () => ({
  useMediaAssets: () => ({ getAllAssetsForId: () => Promise.resolve([]) }),
}))

vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return { ...actual, useToast: () => toast }
})

const loaded = {
  id: 'sale',
  name: 'Sale',
  description: '<p>Old</p>',
  overlay: { position: OverlayPositions.TOP_LEFT },
  metadata: {
    createdAt: '2026-01-01T00:00:00.000Z',
    modifiedAt: '2026-05-01T00:00:00.000Z',
    version: 3,
    mixins: { aiProvenance: 'https://example.test/ai-provenance.json' },
  },
  mixins: { aiProvenance: { source: 'ai', model: 'm1' } },
}

const nameInput = () => {
  const input = screen.getByTestId('label-name').querySelector('input')
  if (!input) throw new Error('no name input')
  return input
}

describe('Label edit', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    window.location.hash = ''
    permissions.granted = [EmployeeDomains.LABELS_MANAGER]
    labelsApi.getLabel.mockResolvedValue(structuredClone(loaded) as never)
    labelsApi.updateLabel.mockResolvedValue(structuredClone(loaded) as never)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('sends the loaded mixins and metadata.mixins to updateLabel next to the edited name', async () => {
    render(
      <MemoryRouter initialEntries={['/sale']}>
        <RefreshValuesProvider>
          <Routes>
            <Route path="/:id" element={<LabelPage />} />
          </Routes>
        </RefreshValuesProvider>
      </MemoryRouter>
    )
    await waitFor(() => expect(nameInput().value).toBe('Sale'))

    fireEvent.change(nameInput(), { target: { value: 'Sale 2' } })
    const save = screen.getByText('Save').closest('button') as HTMLButtonElement
    await waitFor(() => expect(save.disabled).toBe(false))
    fireEvent.click(save)

    await waitFor(() => expect(labelsApi.updateLabel).toHaveBeenCalled())
    expect(labelsApi.updateLabel).toHaveBeenCalledWith({
      ...loaded,
      name: 'Sale 2',
    })
  })
})

describe('Label mixin tabs', () => {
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

  const renderAt = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <RefreshValuesProvider>
          <Routes>
            <Route path="/add" element={<LabelPage />} />
            <Route path="/:id" element={<LabelPage />} />
          </Routes>
        </RefreshValuesProvider>
      </MemoryRouter>
    )

  const tabIds = () =>
    screen
      .getAllByTestId(/^label-tabs-tab-/)
      .map((tab) =>
        tab.getAttribute('data-testid')?.replace('label-tabs-tab-', '')
      )

  const saveButton = () =>
    screen.getByText('Save').closest('button') as HTMLButtonElement

  const open = async () => {
    renderAt('/sale')
    await waitFor(() => expect(nameInput().value).toBe('Sale'))
    await waitFor(() => expect(mixinsForm.loadMixins).toHaveBeenCalled())
  }

  beforeEach(async () => {
    await i18n.changeLanguage('en')
    window.location.hash = ''
    permissions.granted = [EmployeeDomains.LABELS_MANAGER]
    labelsApi.getLabel.mockReset()
    labelsApi.getLabel.mockResolvedValue(structuredClone(withMixins) as never)
    labelsApi.updateLabel.mockReset()
    labelsApi.updateLabel.mockResolvedValue(structuredClone(savedOnce) as never)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows one tab per mixin after the fixed tabs and loads them from the label', async () => {
    await open()

    expect(tabIds()).toEqual(['details', 'media', 'erp', 'provenance'])
    expect(mixinsForm.type).toBe('LABEL')
    expect(mixinsForm.loadMixins).toHaveBeenCalledWith(
      { erp: ERP_V1, provenance: PROVENANCE },
      withMixins.mixins
    )
  })

  it('shows no mixin tab on the add page', async () => {
    renderAt('/add')
    await waitFor(() => expect(nameInput().value).toBe(''))

    expect(tabIds()).toEqual(['details', 'media'])
    expect(mixinsForm.loadMixins).not.toHaveBeenCalled()
  })

  it('saves a mixin tab as the whole mixin and keeps the other mixins and fields', async () => {
    await open()

    await mixinsForm.onEdit?.({ code: 'S-2' }, { key: 'erp', url: ERP_V2 })

    expect(labelsApi.updateLabel).toHaveBeenCalledWith({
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
    expect(toast.showSuccess).toHaveBeenCalledWith('Label updated with success')
    // The tabs follow the saved label's mixins.
    await waitFor(() =>
      expect(mixinsForm.loadMixins).toHaveBeenLastCalledWith(
        savedOnce.metadata.mixins,
        savedOnce.mixins
      )
    )
  })

  it('drops a field cleared in a mixin tab from the saved label', async () => {
    await open()

    await mixinsForm.onEdit?.({ code: 'S-1' }, { key: 'erp', url: ERP_V1 })

    const body = labelsApi.updateLabel.mock.calls[0][0]
    expect(body.mixins?.erp).toEqual({ code: 'S-1' })
    expect(body.mixins?.erp).not.toHaveProperty('note')
  })

  it('makes the mixin tabs read-only without the manager permission', async () => {
    permissions.granted = [EmployeeDomains.LABELS_VIEWER]
    await open()

    expect(mixinsForm.managerPermissions).toBe(false)
  })

  it('lets a manager edit the mixin tabs', async () => {
    await open()

    expect(mixinsForm.managerPermissions).toBe(true)
  })

  it('keeps the mixins and the mixin tabs when the details are saved', async () => {
    labelsApi.updateLabel.mockResolvedValue(
      structuredClone({ ...withMixins, name: 'Sale 2' }) as never
    )
    await open()

    fireEvent.change(nameInput(), { target: { value: 'Sale 2' } })
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() => expect(labelsApi.updateLabel).toHaveBeenCalled())
    const body = labelsApi.updateLabel.mock.calls[0][0]
    expect(body.mixins).toEqual(withMixins.mixins)
    expect(body.metadata?.mixins).toEqual(withMixins.metadata.mixins)
    await waitFor(() => expect(nameInput().value).toBe('Sale 2'))
    // Same mixins after the save: the tabs are not reloaded, so unsaved
    // edits in a mixin tab stay.
    expect(mixinsForm.loadMixins).toHaveBeenCalledTimes(1)
  })

  it('saves the details after a mixin tab save with the new mixin and version', async () => {
    await open()

    await mixinsForm.onEdit?.({ code: 'S-2' }, { key: 'erp', url: ERP_V2 })
    fireEvent.change(nameInput(), { target: { value: 'Sale 2' } })
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())

    await waitFor(() => expect(labelsApi.updateLabel).toHaveBeenCalledTimes(2))
    const body = labelsApi.updateLabel.mock.calls[1][0]
    expect(body.name).toBe('Sale 2')
    expect(body.mixins).toEqual(savedOnce.mixins)
    expect(body.metadata?.mixins).toEqual(savedOnce.metadata.mixins)
    expect(body.metadata?.version).toBe(4)
  })

  it('keeps unsaved details edits when a mixin tab is saved', async () => {
    await open()
    fireEvent.change(nameInput(), { target: { value: 'Sale 2' } })

    await mixinsForm.onEdit?.({ code: 'S-2' }, { key: 'erp', url: ERP_V2 })

    expect(nameInput().value).toBe('Sale 2')
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    // The tab save sent the loaded name, not the unsaved one.
    expect(labelsApi.updateLabel.mock.calls[0][0].name).toBe('Sale')
  })

  it('shows an error and changes nothing when a mixin tab save fails', async () => {
    labelsApi.updateLabel.mockRejectedValueOnce(new Error('boom'))
    await open()

    await mixinsForm.onEdit?.({ code: 'S-2' }, { key: 'erp', url: ERP_V2 })

    expect(toast.showError).toHaveBeenCalledWith(
      'Error while updating label. Check logs for more details.',
      undefined
    )
    expect(toast.showSuccess).not.toHaveBeenCalled()
    expect(mixinsForm.loadMixins).toHaveBeenCalledTimes(1)

    fireEvent.change(nameInput(), { target: { value: 'Sale 2' } })
    await waitFor(() => expect(saveButton().disabled).toBe(false))
    fireEvent.click(saveButton())
    await waitFor(() => expect(labelsApi.updateLabel).toHaveBeenCalledTimes(2))
    expect(labelsApi.updateLabel.mock.calls[1][0].mixins).toEqual(
      withMixins.mixins
    )
  })
})
