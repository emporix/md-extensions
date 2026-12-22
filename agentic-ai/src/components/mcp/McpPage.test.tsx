import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import i18n from '../../translations/i18n'
import type { McpServer } from '../../types/Mcp'

const access = vi.hoisted(() => ({ canManage: true }))

vi.mock('../../hooks/useCanManageAi', () => ({
  useCanManageAi: () => access.canManage,
}))

const servers = [
  {
    id: 'remote-sse',
    name: 'Remote SSE',
    transport: 'sse',
    enabled: true,
  },
  {
    id: 'dynamic-no-tools',
    name: 'Dynamic without tools',
    type: 'dynamic',
    transport: 'streamable_http',
    enabled: false,
    tools: [{ name: 'lookup', enabled: false }],
  },
  {
    id: 'dynamic-with-tool',
    name: 'Dynamic with a tool',
    type: 'dynamic',
    transport: 'streamable_http',
    enabled: false,
    tools: [{ name: 'lookup', enabled: true }],
  },
] as unknown as McpServer[]

vi.mock('../../hooks/useMcp', () => ({
  useMcp: () => ({
    mcpServers: servers,
    loading: false,
    error: null,
    removeMcpServer: vi.fn(),
    toggleMcpServerActive: vi.fn(),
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

import McpPage from './McpPage'

const renderTable = () =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={['/mcp?view=table']}>
      <McpPage />
    </MemoryRouter>
  )

/** The row switch's wrapper (its title) and the switch itself (its classes). */
const rowSwitch = (markup: string, id: string) => ({
  wrapper:
    new RegExp(
      `<span role="presentation" class="ai-list-row-switch switch-with-label"[^>]*>(?=<div class="p-inputswitch[^"]*" data-testid="mcp-toggle-${id}")`
    ).exec(markup)?.[0] ?? '',
  input:
    new RegExp(
      `<div class="p-inputswitch[^"]*" data-testid="mcp-toggle-${id}"`
    ).exec(markup)?.[0] ?? '',
})

describe('McpPage in table view', () => {
  it('keeps the row switch of a dynamic server with no enabled tool disabled, with the reason', () => {
    const markup = renderTable()
    const blocked = rowSwitch(markup, 'dynamic-no-tools')

    expect(blocked.input).toContain('p-disabled')
    expect(blocked.wrapper).toContain(
      `title="${i18n.t('mcp_validation_enabled_tool_required')}"`
    )
    expect(rowSwitch(markup, 'dynamic-with-tool').input).not.toContain(
      'p-disabled'
    )
    expect(rowSwitch(markup, 'remote-sse').wrapper).toContain('title="Active"')
  })

  it('shows the status as a dot with its label and the switch first in the row actions', () => {
    const markup = renderTable()
    const cell =
      [...markup.matchAll(/<div class="ai-list-row-actions">(.*?)<\/td>/g)]
        .map(([, content]) => content)
        .find((content) => content.includes('mcp-toggle-remote-sse"')) ?? ''

    expect(markup).toMatch(
      /<span class="ai-list-status" data-testid="mcp-status-remote-sse"><span class="ai-list-status-dot ai-list-status-dot--enabled"/
    )
    expect(cell.indexOf('mcp-toggle-remote-sse')).toBeLessThan(
      cell.indexOf('mcp-table-row-configure-button-remote-sse')
    )
    expect(
      cell.indexOf('mcp-table-row-configure-button-remote-sse')
    ).toBeLessThan(cell.indexOf('mcp-table-row-remove-button-remote-sse'))
  })

  it('makes every row switch read-only without the manage scope', () => {
    access.canManage = false
    try {
      const markup = renderTable()
      expect(rowSwitch(markup, 'remote-sse').input).toContain('p-disabled')
      expect(rowSwitch(markup, 'remote-sse').wrapper).toContain(
        'title="You need the ai.agent_manage permission to change this."'
      )
    } finally {
      access.canManage = true
    }
  })
})
