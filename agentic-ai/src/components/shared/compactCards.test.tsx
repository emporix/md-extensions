import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import '../../translations/i18n'
import ToolCard from '../tool/ToolCard'
import McpCard from '../mcp/McpCard'
import OAuthCard from '../oauth/OAuthCard'
import TokenCard from '../token/TokenCard'
import { CustomMcpServerTransportType, type McpServer } from '../../types/Mcp'
import type { OAuth } from '../../types/OAuth'
import agentCardCss from '../../styles/components/AgentCard.css?raw'
import agentsCss from '../../styles/agents.css?raw'

const noop = () => undefined

describe('compact AI list card', () => {
  it('is the shared card for tools, MCP servers, OAuth clients and tokens', () => {
    const cards = [
      <ToolCard
        key="tool"
        tool={{ id: 't1', name: 'Slack', type: 'slack', config: {} }}
        onConfigure={noop}
        onRemove={noop}
      />,
      <McpCard
        key="mcp"
        mcpServer={
          {
            id: 'm1',
            name: 'ERP',
            transport: CustomMcpServerTransportType.SSE,
          } as McpServer
        }
        onConfigure={noop}
        onRemove={noop}
      />,
      <OAuthCard
        key="oauth"
        oauth={{ id: 'o1', url: 'https://auth', clientId: 'shop' } as OAuth}
        onToggleActive={noop}
        onConfigure={noop}
        onRemove={noop}
      />,
      <TokenCard
        key="token"
        token={{ id: 'k1', name: 'Key' }}
        onConfigure={noop}
        onRemove={noop}
      />,
    ]

    cards.forEach((card) => {
      const markup = renderToStaticMarkup(card)
      expect(markup).toContain('custom-agent-card')
      expect(markup).toContain('agent-description')
    })
  })

  it('clamps the description to two lines and uses a smaller icon', () => {
    const cardCss = agentCardCss
    expect(cardCss).toMatch(
      /\.custom-agent-card \.agent-description,\s*\.predefined-agent-card \.agent-description \{[^}]*line-clamp: 2;/
    )
    expect(cardCss).toMatch(
      /\.custom-agent-card \.agent-icon,\s*\.predefined-agent-card \.agent-icon \{[^}]*width: 40px;/
    )
  })

  it('fits more cards per row than the former 360px minimum', () => {
    expect(agentsCss).toMatch(/\.agents-grid \{[^}]*minmax\(280px, 1fr\)/)
  })
})
