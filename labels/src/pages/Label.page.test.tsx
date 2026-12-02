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
import { editLabel, fetchLabel } from '@emporix/api-calls'
import i18n from '../translations/i18n'
import { EmployeeDomains } from '../configs/accessControls'
import { RefreshValuesProvider } from '../context/RefreshValuesProvider'
import { OverlayPositions } from '../models/Label.model'
import LabelPage from './Label.page'

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}))

vi.mock('@emporix/api-calls', () => ({
  fetchLabel: vi.fn(),
  editLabel: vi.fn(),
  createLabel: vi.fn(),
}))

vi.mock('../context/PermissionsProvider', () => ({
  usePermissions: () => ({
    hasPermission: (domain: string) =>
      domain === EmployeeDomains.LABELS_MANAGER,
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
    vi.mocked(fetchLabel).mockResolvedValue(structuredClone(loaded) as never)
    vi.mocked(editLabel).mockResolvedValue(structuredClone(loaded) as never)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('sends the loaded mixins and metadata.mixins to editLabel next to the edited name', async () => {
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

    await waitFor(() => expect(editLabel).toHaveBeenCalled())
    expect(editLabel).toHaveBeenCalledWith({ ...loaded, name: 'Sale 2' })
  })
})
