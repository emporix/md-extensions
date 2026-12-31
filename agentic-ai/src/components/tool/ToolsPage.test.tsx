import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import '../../translations/i18n'
import type { Tool } from '../../types/Tool'

vi.mock('../../contexts/AppStateContext', () => ({
  useAppState: () => ({
    tenant: 'testtenant',
    token: 'token',
    language: 'en',
    contentLanguage: 'en',
  }),
}))

vi.mock('../../contexts/ToastContext', () => ({
  useToast: () => ({ showSuccess: vi.fn(), showError: vi.fn() }),
}))

vi.mock('../../hooks/useCanManageAi', () => ({ useCanManageAi: () => true }))

vi.mock('../../hooks/useReindexJobs', () => ({
  useReindexJobs: () => ({
    disabledReindexEntityTypes: new Set<string>(),
    startPollingJob: vi.fn(),
  }),
}))

vi.mock('../../services/indexingService', () => ({ reindex: vi.fn() }))

const tools: Tool[] = [
  {
    id: 'products-rag',
    name: 'Products RAG',
    type: 'rag_emporix',
    config: { entityType: 'product' },
    enabled: true,
  },
  { id: 'slack', name: 'Slack', type: 'slack', config: {}, enabled: false },
]

vi.mock('../../hooks/useTools', () => ({
  useTools: () => ({
    tools,
    loading: false,
    error: null,
    removeTool: vi.fn(),
    toggleToolActive: vi.fn(),
    deleteConfirmVisible: false,
    hideDeleteConfirm: vi.fn(),
    confirmDelete: vi.fn(),
    forceDeleteConfirmVisible: false,
    hideForceDeleteConfirm: vi.fn(),
    confirmForceDelete: vi.fn(),
    forceToggleConfirmVisible: false,
    hideForceToggleConfirm: vi.fn(),
    confirmForceToggle: vi.fn(),
  }),
}))

import ToolsPage from './ToolsPage'

const renderTable = () =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={['/tools?view=table']}>
      <ToolsPage />
    </MemoryRouter>
  )

/** The row's actions from left to right: the switch, a spacer, then each button's action class. */
const actionsOf = (markup: string, id: string) => {
  const cell =
    [...markup.matchAll(/<div class="ai-list-row-actions">(.*?)<\/td>/g)]
      .map(([, content]) => content)
      .find((content) => content.includes(`tools-toggle-${id}"`)) ?? ''
  return [
    ...cell.matchAll(
      /data-testid="tools-(toggle)-[^"]*"|class="ai-list-(action-spacer)"|data-testid="tools-table-row-([a-z-]+)-button-/g
    ),
  ].map(([, toggle, spacer, button]) => toggle ?? spacer ?? button)
}

describe('ToolsPage in table view', () => {
  it('orders the row actions switch, re-index, configure, remove (remove at the right edge)', () => {
    const markup = renderTable()

    expect(actionsOf(markup, 'products-rag')).toEqual([
      'toggle',
      'reindex',
      'configure',
      'remove',
    ])
    expect(actionsOf(markup, 'slack')).toEqual([
      'toggle',
      'action-spacer',
      'configure',
      'remove',
    ])
  })

  it('shows the status as a dot with its label, not as a switch', () => {
    const markup = renderTable()
    const status = (id: string) =>
      new RegExp(
        `<span class="ai-list-status" data-testid="tools-status-${id}">(.*?)</td>`
      ).exec(markup)?.[1] ?? ''

    expect(status('products-rag')).toContain('ai-list-status-dot--enabled')
    expect(status('products-rag')).toContain('>Active<')
    expect(status('slack')).toContain('ai-list-status-dot--disabled')
    expect(status('slack')).not.toContain('p-inputswitch')
  })
})
