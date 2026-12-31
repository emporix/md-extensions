import type { ReactElement, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '../../test-utils/hookHarness'

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  const { hooks } = await import('../../test-utils/hookHarness')
  return {
    ...actual,
    ...hooks,
    default: { ...actual, ...hooks },
  }
})

const chat = vi.hoisted(() => ({
  search: '',
  setSearchParams: (() => undefined) as (...args: unknown[]) => void,
}))

vi.mock('react-router', () => ({
  Link: () => null,
  useSearchParams: () => [
    new URLSearchParams(chat.search),
    chat.setSearchParams,
  ],
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock('@emporix/component-library', () => ({
  ConfirmBox: () => null,
  Dropdown: () => null,
  FieldLabel: () => null,
  InputText: () => null,
  PrimaryButton: () => null,
  SecondaryButton: () => null,
}))

vi.mock('../shared/AiGeneratedNotice', () => ({
  AiGeneratedNotice: () => null,
}))
vi.mock('./AssistantMessageContent', () => ({
  AssistantMessageContent: () => null,
}))
vi.mock('./ChatMessageArtifacts', () => ({ default: () => null }))
vi.mock('./RichResizeHandle', () => ({ RichResizeHandle: () => null }))

vi.mock('../../services/agentService', () => ({
  patchCustomAgent: vi.fn(),
  createRecommendedPromptsAgent: vi.fn(),
}))

vi.mock('../../contexts/AppStateContext', () => ({
  useAppState: () => ({ contentLanguage: 'en' }),
}))
vi.mock('../../contexts/ToastContext', () => ({
  useToast: () => ({ showError: vi.fn() }),
}))

const agent = {
  id: 'order-bot',
  name: { en: 'Order bot' },
  enabled: true,
  tags: ['chat'],
  triggers: [],
}

vi.mock('../../hooks/useAgentChat', () => ({
  useAgentChat: () => ({
    messages: [],
    status: 'idle',
    activity: null,
    sessionId: null,
    send: vi.fn(),
    reset: vi.fn(),
    stop: vi.fn(),
  }),
}))
vi.mock('../../hooks/useAgents', () => ({
  useAgents: () => ({
    customAgents: [agent],
    customAgentsLoading: false,
    refreshCustomAgents: vi.fn(),
  }),
}))
vi.mock('../../hooks/useMyIamScopes', () => ({
  useMyIamScopes: () => ({
    scopes: [{ id: 'ai.agent_manage' }],
    loading: false,
  }),
}))
vi.mock('../../hooks/useChatRecommendations', () => ({
  useChatRecommendations: () => ({ recommendations: [], loading: false }),
}))
vi.mock('../../hooks/useHelperAgentProvisioning', () => ({
  isEnabledAgentPresent: () => false,
  useHelperAgentProvisioning: () => ({
    provisioningAgent: false,
    handleEnableHelperAgent: vi.fn(),
  }),
}))

import AgentChatPage from './AgentChatPage'

type ClickTarget = ReactElement<{
  className?: string
  children?: ReactNode
  onClick?: () => void
}>

/** The first element in the tree with `className`. */
const findByClass = (
  node: ReactNode,
  className: string
): ClickTarget | undefined => {
  if (Array.isArray(node)) {
    return node
      .map((child: ReactNode) => findByClass(child, className))
      .find(Boolean)
  }
  if (!node || typeof node !== 'object' || !('props' in node)) {
    return undefined
  }
  const element = node as ClickTarget
  return element.props.className === className
    ? element
    : findByClass(element.props.children, className)
}

const location = { pathname: '/', href: '' }

beforeEach(() => {
  location.href = ''
  vi.stubGlobal('window', { location, innerHeight: 900 })
  vi.stubGlobal('document', { getElementById: () => null })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const clickEditAgent = (search: string): string => {
  chat.search = search
  const { result } = renderHook(() => AgentChatPage() as ReactNode, {})
  findByClass(result.current, 'agent-chat-edit-btn')?.props.onClick?.()
  return location.href
}

describe('AgentChatPage edit agent', () => {
  it('opens the agent detail page with the agents list keys the chat page carries', () => {
    expect(
      clickEditAgent(
        'agent=order-bot&view=table&p.tag=chat&tpl.sort=name%3ADESC'
      )
    ).toBe(
      '/#/agents/order-bot/edit?view=table&p.tag=chat&tpl.sort=name%3ADESC'
    )
  })

  it('opens the agent detail page without a query when the chat was opened from the menu', () => {
    expect(clickEditAgent('agent=order-bot')).toBe('/#/agents/order-bot/edit')
  })
})
