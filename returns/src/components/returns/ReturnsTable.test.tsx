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
import { listReturnsCall, listSchemasCall } from '@emporix/api-calls/next'
import i18n from '../../translations/i18n'
import { DashboardProvider } from '../../context/Dashboard.context'
import { RefreshValuesProvider } from '../../context/RefreshValuesProvider'
import { UIBlockerProvider } from '../../context/UIBlocker'
import ReturnsTable from './ReturnsTable'

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}))
const configuration = vi.hoisted(() => ({
  // Stable reference: TableExtensions re-reads its columns when it changes.
  tableConfigurations: [] as unknown[],
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listReturnsCall: vi.fn(),
  deleteReturnCall: vi.fn(),
  listSchemasCall: vi.fn(),
}))

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

vi.mock('../../context/ConfigurationProvider', () => ({
  useConfiguration: () => ({
    languages: [{ id: 'en' }],
    tableConfigurations: configuration.tableConfigurations,
    fetchTableConfiguration: () => [],
    fetchVisibleColumns: () => [],
    getTableMixinColumns: () => [],
    updateTableConfiguration: vi.fn(),
  }),
}))

vi.mock('@emporix/component-library', async () => {
  const actual = await vi.importActual<
    typeof import('@emporix/component-library')
  >('@emporix/component-library')
  return { ...actual, useToast: () => toast }
})

const rows = [
  {
    id: 'R-1',
    requestor: {
      customerId: 'C-1',
      firstName: 'Ann',
      lastName: 'Lee',
      email: 'ann@example.com',
    },
    metadata: { createdAt: '2026-11-01T10:00:00.000Z' },
    expiryDate: '2026-12-01T10:00:00.000Z',
    siteCode: 'main',
    approvalStatus: 'PENDING',
  },
]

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
        <UIBlockerProvider>
          <RefreshValuesProvider>
            <ReturnsTable />
          </RefreshValuesProvider>
        </UIBlockerProvider>
      </MemoryRouter>
    </DashboardProvider>
  )

const headerCell = (text: string) =>
  screen
    .getAllByRole('columnheader')
    .find((cell) => cell.textContent === text) as HTMLElement

describe('ReturnsTable', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    vi.mocked(listSchemasCall).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })
    vi.mocked(listReturnsCall).mockResolvedValue({
      values: rows as never,
      totalRecords: rows.length,
    } as never)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("shows the customer's email next to the customer's name", async () => {
    renderList()

    const row = await screen.findByText('ann@example.com')
    const headers = screen
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent)
    expect(headers.indexOf('Customer email')).toBe(
      headers.indexOf('Customer last name') + 1
    )
    expect(
      within(row.closest('tr') as HTMLElement).getByText('Ann')
    ).toBeTruthy()
  })

  it("filters the returns by the customer's email", async () => {
    renderList()
    await screen.findByText('ann@example.com')

    const filterRow = screen.getAllByRole('row')[1]
    const filters = within(filterRow).getAllByRole('textbox')
    // First name, last name, email: the email filter is the third text filter.
    fireEvent.change(filters[2], { target: { value: 'ann@' } })

    // The table applies a typed filter after a short delay.
    await waitFor(
      () => {
        const [params] = vi.mocked(listReturnsCall).mock.lastCall ?? []
        expect(params?.filters).toContainEqual({
          field: 'requestor.email',
          op: 'contains',
          value: 'ann@',
        })
      },
      { timeout: 3000 }
    )
  })

  it('keeps the name, email and return number columns at a readable minimum width', async () => {
    renderList()
    await screen.findByText('ann@example.com')

    expect(headerCell('Customer first name').style.minWidth).toBe('180px')
    expect(headerCell('Customer last name').style.minWidth).toBe('180px')
    expect(headerCell('Customer email').style.minWidth).toBe('250px')
    expect(headerCell('Return number').style.minWidth).toBe('225px')
  })
})
