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
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { listSchemasCall } from '@emporix/api-calls/next'
import { fetchLabelsPage } from '../../api/labels'
import i18n from '../../translations/i18n'
import { EmployeeDomains } from '../../configs/accessControls'
import { DashboardProvider } from '../../context/Dashboard.context'
import { RefreshValuesProvider } from '../../context/RefreshValuesProvider'
import LabelsTable from './LabelsTable'

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}))
const permissions = vi.hoisted(() => ({ granted: [] as string[] }))
const configuration = vi.hoisted(() => ({
  mixins: [] as { key: string; label: Record<string, string>; type: string }[],
  // Stable reference: TableExtensions re-reads its columns when it changes.
  tableConfigurations: [] as unknown[],
  update: vi.fn(),
}))

vi.mock('../../api/labels', () => ({ fetchLabelsPage: vi.fn() }))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  deleteLabelCall: vi.fn(),
  deleteLabelMediaCall: vi.fn(),
  listSchemasCall: vi.fn(),
}))

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: (domain: string) => permissions.granted.includes(domain),
  }),
}))

vi.mock('../../context/ConfigurationProvider', () => ({
  useConfiguration: () => ({
    languages: [{ id: 'en' }],
    tableConfigurations: configuration.tableConfigurations,
    fetchTableConfiguration: () => [],
    fetchVisibleColumns: () => [],
    getTableMixinColumns: (key: string) =>
      key === 'ext_labels' ? configuration.mixins : [],
    updateTableConfiguration: configuration.update,
  }),
}))

vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return { ...actual, useToast: () => toast }
})

const rows = [
  { id: 'acme', name: 'Acme', mixins: { erp: { code: 'B-1' } } },
  { id: 'other', name: 'Other' },
]

const erpCode = { key: 'erp.code', label: { en: 'ERP code' }, type: 'TEXT' }

const renderList = () =>
  render(
    <DashboardProvider
      appState={{
        tenant: 'tenant-a',
        language: 'en',
        token: '',
        contentLanguage: 'en',
        onError: () => undefined,
      }}
    >
      <MemoryRouter initialEntries={['/']}>
        <RefreshValuesProvider>
          <LabelsTable />
        </RefreshValuesProvider>
      </MemoryRouter>
    </DashboardProvider>
  )

const headers = () =>
  screen.getAllByRole('columnheader').map((cell) => cell.textContent ?? '')

const rowFor = (name: string) => {
  const row = screen
    .getAllByRole('row')
    .find((r) => within(r).queryByText(name))
  if (!row) throw new Error(`no row for ${name}`)
  return row
}

describe('LabelsTable mixin columns', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    permissions.granted = [EmployeeDomains.LABELS_MANAGER]
    configuration.mixins = []
    configuration.update.mockResolvedValue(undefined)
    vi.mocked(listSchemasCall).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })
    vi.mocked(fetchLabelsPage).mockResolvedValue({
      values: rows as never,
      totalRecords: rows.length,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("shows a saved mixin column with each row's value, without filter or sort", async () => {
    configuration.mixins = [erpCode]
    renderList()
    await screen.findByText('Acme')

    expect(headers()).toContain('ERP code')
    expect(within(rowFor('Acme')).getByText('B-1')).toBeTruthy()
    const header = screen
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
          attributes: [{ key: 'code', name: { en: 'ERP code' }, type: 'TEXT' }],
        },
      ] as never,
      totalRecords: 1,
    })
    renderList()
    await screen.findByText('Acme')

    fireEvent.click(screen.getByTestId('table-extensions-open'))
    await waitFor(() =>
      expect(listSchemasCall).toHaveBeenCalledWith(
        { type: 'LABEL' },
        { tenant: 'tenant-a' }
      )
    )
    fireEvent.click(
      within(screen.getByTestId('mixin-columns-dropdown')).getByRole('combobox')
    )
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'erp.code' }))
    expect(await screen.findByTestId('erp.code-switch')).toBeTruthy()
    fireEvent.click(screen.getByTestId('table-extensions-save'))

    await waitFor(() => expect(configuration.update).toHaveBeenCalled())
    const [key, config] = configuration.update.mock.calls[0]
    expect(key).toBe('ext_labels')
    expect(config.table.mixins).toEqual([erpCode])
    expect(config.table.columns.map((c: { key: string }) => c.key)).toEqual([
      'image',
      'name',
    ])
  })

  it('keeps the saved mixin columns when a standard column is toggled', async () => {
    configuration.mixins = [erpCode]
    renderList()
    await screen.findByText('Acme')

    fireEvent.click(screen.getByTestId('table-extensions-open'))
    fireEvent.click(
      within(screen.getByTestId('column-toggle-image')).getByRole('switch')
    )
    fireEvent.click(screen.getByTestId('table-extensions-save'))

    await waitFor(() => expect(configuration.update).toHaveBeenCalled())
    const [, config] = configuration.update.mock.calls[0]
    expect(config.table.mixins).toEqual([erpCode])
    expect(
      config.table.columns.find((c: { key: string }) => c.key === 'image')
        ?.visible
    ).toBe(false)
  })

  it('keeps the column panel read-only without the manager permission', async () => {
    permissions.granted = [EmployeeDomains.LABELS_VIEWER]
    configuration.mixins = [erpCode]
    renderList()
    await screen.findByText('Acme')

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
      (screen.getByTestId('erp.code-edit-button') as HTMLButtonElement).disabled
    ).toBe(true)
    expect(
      (screen.getByTestId('table-extensions-save') as HTMLButtonElement)
        .disabled
    ).toBe(true)
  })
})
