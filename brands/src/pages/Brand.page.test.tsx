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
import { editBrand, fetchBrand } from '@emporix/api-calls'
import i18n from '../translations/i18n'
import { EmployeeDomains } from '../configs/accessControls'
import { RefreshValuesProvider } from '../context/RefreshValuesProvider'
import BrandPage from './Brand.page'

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}))

vi.mock('@emporix/api-calls', () => ({
  fetchBrand: vi.fn(),
  editBrand: vi.fn(),
  createBrand: vi.fn(),
}))

vi.mock('../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: (domain: string) =>
      domain === EmployeeDomains.BRANDS_MANAGER,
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
  id: 'acme',
  name: 'Acme',
  description: '<p>Old</p>',
  metadata: {
    createdAt: '2026-01-01T00:00:00.000Z',
    modifiedAt: '2026-05-01T00:00:00.000Z',
    version: 3,
    mixins: { aiProvenance: 'https://example.test/ai-provenance.json' },
  },
  mixins: { aiProvenance: { source: 'ai', model: 'm1' } },
}

const nameInput = () => {
  const input = screen.getByTestId('brand-name').querySelector('input')
  if (!input) throw new Error('no name input')
  return input
}

describe('Brand edit', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    window.location.hash = ''
    vi.mocked(fetchBrand).mockResolvedValue(structuredClone(loaded) as never)
    vi.mocked(editBrand).mockResolvedValue(structuredClone(loaded) as never)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('sends the loaded mixins and metadata.mixins to editBrand next to the edited name', async () => {
    render(
      <MemoryRouter initialEntries={['/acme']}>
        <RefreshValuesProvider>
          <Routes>
            <Route path="/:id" element={<BrandPage />} />
          </Routes>
        </RefreshValuesProvider>
      </MemoryRouter>
    )
    await waitFor(() => expect(nameInput().value).toBe('Acme'))

    fireEvent.change(nameInput(), { target: { value: 'Acme 2' } })
    const save = screen.getByText('Save').closest('button') as HTMLButtonElement
    await waitFor(() => expect(save.disabled).toBe(false))
    fireEvent.click(save)

    await waitFor(() => expect(editBrand).toHaveBeenCalled())
    expect(editBrand).toHaveBeenCalledWith({ ...loaded, name: 'Acme 2' })
  })
})
