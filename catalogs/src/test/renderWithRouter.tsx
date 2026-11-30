import type { ReactNode } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { RefreshValuesProvider } from '../context/RefreshValuesProvider'
import { DashboardProvider } from '../context/Dashboard.context'
import type { AppState } from '../models/AppState.model'
import { DEFAULT_APP_CURRENCY } from '../constants/currency'

const LocationDisplay = () => {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

const appStateFor = (tenant: string, contentLanguage: string): AppState => ({
  tenant,
  language: 'en',
  token: '',
  contentLanguage,
  currency: DEFAULT_APP_CURRENCY,
  onError: () => {
    // NOOP
  },
})

/**
 * Renders the remote's hash routes in memory, starting at `path`.
 * `switchTenant` and `switchContentLanguage` re-render the same tree with
 * another host tenant or content language, the way the host does without
 * remounting the remote. `contentLanguage` is the host's content language, as
 * the host configuration spells it.
 */
export const renderAt = (
  path: string,
  routes: { list: ReactNode; detail: ReactNode },
  tenant = '',
  { contentLanguage = 'en' }: { contentLanguage?: string } = {}
) => {
  const current = { tenant, contentLanguage }
  const tree = () => (
    <DashboardProvider
      appState={appStateFor(current.tenant, current.contentLanguage)}
    >
      <MemoryRouter initialEntries={[path]}>
        <RefreshValuesProvider>
          <Routes>
            <Route path="/" element={routes.list} />
            <Route path="/add" element={routes.detail} />
            <Route path="/:id" element={routes.detail} />
          </Routes>
          <LocationDisplay />
        </RefreshValuesProvider>
      </MemoryRouter>
    </DashboardProvider>
  )
  const result = render(tree())
  return {
    ...result,
    switchTenant: (nextTenant: string) => {
      current.tenant = nextTenant
      result.rerender(tree())
    },
    switchContentLanguage: (nextLanguage: string) => {
      current.contentLanguage = nextLanguage
      result.rerender(tree())
    },
  }
}
