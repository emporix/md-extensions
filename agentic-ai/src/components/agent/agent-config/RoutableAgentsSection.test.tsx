import type { ReactElement, ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from '../../../test-utils/hookHarness'
import type { CustomAgent } from '../../../types/Agent'

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  const { hooks } = await import('../../../test-utils/hookHarness')
  return {
    ...actual,
    ...hooks,
    default: { ...actual, ...hooks },
  }
})

const navigate = vi.fn()

vi.mock('react-router', () => ({
  useNavigate: () => navigate,
  useLocation: () => ({
    pathname: '/agents/ai-assistant/edit',
    search: '?view=table&p.tag=chat&tpl.sort=name%3AASC&tab=general',
  }),
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock('../../../contexts/AppStateContext', () => ({
  useAppState: () => ({ contentLanguage: 'en' }),
}))

import { RoutableAgentsSection } from './RoutableAgentsSection'

type Props = { readonly agents: readonly CustomAgent[] }

/** The first element in the tree with `className`. */
const findByClass = (
  node: ReactNode,
  className: string
): ReactElement<{ onClick?: () => void }> | undefined => {
  if (Array.isArray(node)) {
    return node
      .map((child: ReactNode) => findByClass(child, className))
      .find(Boolean)
  }
  if (!node || typeof node !== 'object' || !('props' in node)) {
    return undefined
  }
  const element = node as ReactElement<{
    className?: string
    children?: ReactNode
    onClick?: () => void
  }>
  return element.props.className === className
    ? element
    : findByClass(element.props.children, className)
}

describe('RoutableAgentsSection', () => {
  it('opens a routed agent with the list keys, so Back returns to the filtered list', () => {
    const agent = {
      id: 'order-bot',
      name: { en: 'Order bot' },
      enabled: true,
      tags: ['chat'],
      triggers: [{ type: 'endpoint' }],
    } as unknown as CustomAgent
    const { result } = renderHook(
      ({ agents }: Props) => RoutableAgentsSection({ agents }) as ReactNode,
      { agents: [agent] }
    )

    findByClass(result.current, 'routable-agents-link')?.props.onClick?.()

    expect(navigate).toHaveBeenCalledWith({
      pathname: '/agents/order-bot/edit',
      search: '?view=table&p.tag=chat&tpl.sort=name%3AASC',
    })
  })
})
