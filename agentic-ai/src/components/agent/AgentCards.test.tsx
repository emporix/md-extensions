import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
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

import CustomAgentCard from './CustomAgentCard'
import PredefinedAgentCard from './PredefinedAgentCard'

const buttonTag = (markup: string, className: string): string =>
  markup.match(
    new RegExp(`<button[^>]*class="text-button ${className}"[^>]*>`)
  )?.[0] ?? ''

const customAgent = (enabled: boolean): CustomAgent =>
  ({
    id: 'support-bot',
    name: { en: 'Support bot' },
    description: { en: 'Answers tickets' },
    enabled,
    tags: ['support'],
  }) as unknown as CustomAgent

const template = {
  id: 'tpl-support',
  name: { en: 'Support template' },
  description: { en: 'Starter' },
  enabled: true,
  tags: [],
} as unknown as AgentTemplate

const renderCustom = (enabled: boolean, canManage: boolean) =>
  renderToStaticMarkup(
    <CustomAgentCard
      agent={customAgent(enabled)}
      onToggleActive={() => undefined}
      onConfigure={() => undefined}
      onRemove={() => undefined}
      canManage={canManage}
    />
  )

describe('CustomAgentCard', () => {
  it('highlights an enabled agent', () => {
    expect(renderCustom(true, true)).toContain('card-enabled')
    expect(renderCustom(false, true)).not.toContain('card-enabled')
  })

  it('keeps Configure, Logs and Export but blocks Remove and the switch when read-only', () => {
    const markup = renderCustom(false, false)

    expect(buttonTag(markup, 'remove-button')).toContain('disabled=""')
    expect(buttonTag(markup, 'configure-button')).not.toContain('disabled')
    expect(buttonTag(markup, 'view-logs-button')).not.toContain('disabled')
    expect(buttonTag(markup, 'export-button')).not.toContain('disabled')
    expect(markup).toMatch(/p-inputswitch[^"]*p-disabled/)
  })
})

describe('PredefinedAgentCard', () => {
  const renderTemplate = (canManage: boolean) =>
    renderToStaticMarkup(
      <PredefinedAgentCard
        agent={template}
        onToggleActive={() => undefined}
        onAddAgent={() => undefined}
        canManage={canManage}
      />
    )

  it('keeps the white card with a status dot', () => {
    const markup = renderTemplate(true)
    expect(markup).toContain('predefined-agent-card')
    expect(markup).toContain('status-dot-active')
    expect(markup).not.toContain('card-enabled')
  })

  it('disables Add agent without manage rights', () => {
    expect(buttonTag(renderTemplate(false), 'add-agent-button')).toContain(
      'disabled=""'
    )
    expect(buttonTag(renderTemplate(true), 'add-agent-button')).not.toContain(
      'disabled'
    )
  })
})
