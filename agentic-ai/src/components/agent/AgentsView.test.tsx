import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import '../../translations/i18n'
import type { AgentTemplate, CustomAgent } from '../../types/Agent'

vi.mock('../../contexts/AppStateContext', () => ({
  useAppState: () => ({
    tenant: 'testtenant',
    token: 'token',
    language: 'en',
    contentLanguage: 'en',
  }),
}))

vi.mock('../../contexts/ToastContext', () => ({
  useToast: () => ({
    showSuccess: vi.fn(),
    showError: vi.fn(),
    showInfo: vi.fn(),
    showWarning: vi.fn(),
  }),
}))

const access = vi.hoisted(() => ({ canManage: true }))

vi.mock('../../hooks/useCanManageAi', () => ({
  useCanManageAi: () => access.canManage,
}))

vi.mock('../../hooks/useAgentExport', () => ({
  useAgentExport: () => ({
    exportAgent: vi.fn(),
    isExporting: () => false,
  }),
}))

vi.mock('./AddAgentDialog', () => ({ default: () => null }))
vi.mock('./ImportAgentDialog', () => ({ default: () => null }))

const customAgent = (
  id: string,
  enabled: boolean,
  tags: string[]
): CustomAgent =>
  ({
    id,
    name: { en: id },
    description: { en: '' },
    enabled,
    tags,
  }) as unknown as CustomAgent

const template = (
  id: string,
  enabled: boolean,
  tags: string[]
): AgentTemplate =>
  ({
    id,
    name: { en: id },
    description: { en: '' },
    enabled,
    tags,
  }) as unknown as AgentTemplate

vi.mock('../../hooks/useAgents', () => ({
  useAgents: () => ({
    agents: [
      template('tpl-support', true, ['support']),
      template('tpl-risk', false, ['risk']),
    ],
    loading: false,
    error: null,
    customAgents: [
      customAgent('support-bot', true, ['chat']),
      customAgent('fraud-check', false, ['risk']),
    ],
    customAgentsLoading: false,
    customAgentsError: null,
    toggleAgentActive: vi.fn(),
    toggleCustomAgentActive: vi.fn(),
    removeCustomAgent: vi.fn(),
    refreshCustomAgents: vi.fn(),
    deleteConfirmVisible: false,
    hideDeleteConfirm: vi.fn(),
    confirmDelete: vi.fn(),
    forceDeleteConfirmVisible: false,
    hideForceDeleteConfirm: vi.fn(),
    confirmForceDelete: vi.fn(),
  }),
}))

import AgentsView from './AgentsView'

const render = (search = '') =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/agents${search}`]}>
      <AgentsView />
    </MemoryRouter>
  )

/** The page split into My Agents and Predefined Agents. */
const sections = (markup: string) => {
  const start = markup.indexOf('class="predefined-agents-section"')
  return start === -1
    ? { mine: markup, predefined: null }
    : { mine: markup.slice(0, start), predefined: markup.slice(start) }
}

const tableRowIds = (markup: string, tableId: string) =>
  [
    ...markup.matchAll(
      new RegExp(`data-testid="${tableId}-row-[a-z-]+-button-([a-z-]+)"`, 'g')
    ),
  ]
    .map(([, id]) => id)
    .filter((id, index, all) => all.indexOf(id) === index)

const cardIds = (markup: string, cardClass: string) =>
  [
    ...markup.matchAll(
      new RegExp(
        `<div title="ID: ([a-z-]+)"><div class="p-card[^"]*${cardClass}`,
        'g'
      )
    ),
  ].map(([, id]) => id)

describe('AgentsView in card view', () => {
  it('shows the filter panel and both sections as cards', () => {
    const markup = render()
    const { mine, predefined } = sections(markup)

    expect(markup).toContain('data-testid="agents-filters"')
    expect(cardIds(mine, 'custom-agent-card')).toEqual([
      'support-bot',
      'fraud-check',
    ])
    expect(predefined).not.toBeNull()
    expect(cardIds(predefined ?? '', 'predefined-agent-card')).toEqual([
      'tpl-support',
      'tpl-risk',
    ])
    expect(markup).not.toContain('id="agents-table"')
    expect(markup).not.toContain('id="agentTemplates-table"')
  })

  it('applies the panel from the URL to both sections', () => {
    const { mine, predefined } = sections(render('?p.status=active'))

    expect(cardIds(mine, 'custom-agent-card')).toEqual(['support-bot'])
    expect(cardIds(predefined ?? '', 'predefined-agent-card')).toEqual([
      'tpl-support',
    ])
  })

  it('hides the predefined agents when the panel says so', () => {
    const markup = render('?p.templates=hidden')

    expect(sections(markup).predefined).toBeNull()
    expect(markup).toContain('data-testid="agents-filters"')
  })
})

describe('AgentsView in table view', () => {
  it('drops the filter panel and shows both sections as tables', () => {
    const markup = render('?view=table')
    const { mine, predefined } = sections(markup)

    expect(markup).not.toContain('data-testid="agents-filters"')
    expect(markup).not.toContain('class="agent-filters')
    expect(mine).toContain('id="agents-table"')
    expect(predefined).toContain('id="agentTemplates-table"')
    expect(tableRowIds(predefined ?? '', 'agentTemplates-table')).toEqual([
      'tpl-support',
      'tpl-risk',
    ])
  })

  it('ignores the panel keys, which stay in the URL for the card view', () => {
    const { mine, predefined } = sections(
      render('?view=table&p.status=active&p.tag=chat&p.templates=hidden')
    )

    expect(tableRowIds(mine, 'agents-table')).toEqual([
      'support-bot',
      'fraud-check',
    ])
    expect(tableRowIds(predefined ?? '', 'agentTemplates-table')).toEqual([
      'tpl-support',
      'tpl-risk',
    ])
  })

  it('filters the predefined agents table by its own tpl. keys only', () => {
    const { mine, predefined } = sections(
      render('?view=table&tpl.f.status=inactive')
    )

    expect(tableRowIds(mine, 'agents-table')).toEqual([
      'support-bot',
      'fraud-check',
    ])
    expect(tableRowIds(predefined ?? '', 'agentTemplates-table')).toEqual([
      'tpl-risk',
    ])
  })

  it('gives both tables the same actions width, so their columns line up', () => {
    const { mine, predefined } = sections(render('?view=table'))
    const actionsWidth = (markup: string) => {
      const header = /<th[^>]*ai-list-col-actions[^>]*>/.exec(markup)?.[0]
      return /width:([^;"]+)/.exec(header ?? '')?.[1]
    }

    expect(actionsWidth(mine)).toBe('8.25rem')
    expect(actionsWidth(predefined ?? '')).toBe(actionsWidth(mine))
  })

  it('disables Add Agent on predefined agent rows without the manage scope', () => {
    access.canManage = false
    try {
      const { predefined } = sections(render('?view=table'))
      const addButton =
        /<button[^>]*data-testid="agentTemplates-table-row-add-agent-button-tpl-support"[^>]*>/.exec(
          predefined ?? ''
        )?.[0] ?? ''

      expect(addButton).toContain('disabled')
      expect(addButton).toContain(
        'You need the ai.agent_manage permission to change this.'
      )
    } finally {
      access.canManage = true
    }
  })

  it('shows a read-only status and Add Agent on predefined agent rows', () => {
    const { predefined } = sections(render('?view=table'))
    const addButton = (id: string) =>
      new RegExp(
        `<button[^>]*data-testid="agentTemplates-table-row-add-agent-button-${id}"[^>]*>`
      ).exec(predefined ?? '')?.[0] ?? ''

    expect(predefined).toContain(
      'data-testid="agentTemplates-status-tpl-support"'
    )
    expect(predefined).not.toContain('p-inputswitch')
    expect(addButton('tpl-support')).not.toContain('disabled')
    expect(addButton('tpl-risk')).toContain('disabled')
    expect(addButton('tpl-risk')).toContain('This template is not enabled')
  })
})
