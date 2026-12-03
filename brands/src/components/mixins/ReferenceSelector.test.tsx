/**
 * @vitest-environment jsdom
 */
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { FormProvider, useForm } from 'react-hook-form'
import '../../translations/i18n'
import { DashboardProvider } from '../../context/Dashboard.context'
import type { AppState } from '../../models/AppState.model'
import { ReferenceSelector, type ReferenceItem } from './ReferenceSelector'

vi.mock('../../context/PermissionsProvider', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

const appState = (contentLanguage: string): AppState => ({
  tenant: 'tnt',
  language: 'en',
  token: '',
  contentLanguage,
  onError: () => {
    // NOOP
  },
})

const Form = ({ children }: { children: ReactNode }) => {
  const methods = useForm()
  return <FormProvider {...methods}>{children}</FormProvider>
}

const renderSelector = (
  contentLanguage: string,
  referenceType: string,
  found: ReferenceItem
) =>
  render(
    <DashboardProvider appState={appState(contentLanguage)}>
      <MemoryRouter>
        <Form>
          <ReferenceSelector
            value={['found', 'gone']}
            onChange={() => undefined}
            referenceType={referenceType}
            // The parent resolved one of the two ids; the other is gone
            externalItems={[found]}
          />
        </Form>
      </MemoryRouter>
    </DashboardProvider>
  )

describe('ReferenceSelector', () => {
  afterEach(cleanup)

  // COP-7488: a reference that cannot be found shows its id in any content
  // language, not `--`. Products are labelled by `name`, categories by
  // `localizedName`.
  it.each([
    ['PRODUCT', { id: 'found', name: { 'de-AT': 'Bohrer' } }],
    [
      'CATEGORY',
      {
        id: 'found',
        name: '',
        localizedName: { 'de-AT': 'Bohrer' },
      } as unknown as ReferenceItem,
    ],
  ])(
    'shows the id of a %s reference that cannot be found',
    async (referenceType, found) => {
      renderSelector('de-at', referenceType, found)

      expect(await screen.findByText('Bohrer')).toBeTruthy()
      expect(screen.getByText('gone')).toBeTruthy()
    }
  )
})
