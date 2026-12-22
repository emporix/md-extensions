import { describe, expect, it } from 'vitest'
import {
  AGENTS_LIST_CONFIG,
  MCP_LIST_CONFIG,
  OAUTH_LIST_CONFIG,
  TEMPLATES_LIST_CONFIG,
  TOKENS_LIST_CONFIG,
  TOOLS_LIST_CONFIG,
  agentSearchValues,
  mcpSearchValues,
  mcpTypeOf,
  oauthSearchValues,
  toAgentListRow,
  toMcpListRow,
  toOAuthListRow,
  toToolListRow,
  toTokenListRow,
  tokenSearchValues,
  toolSearchValues,
} from './aiListConfigs'
import {
  applyListTableQuery,
  parseListQuery,
  writeListQuery,
} from './listQuery.helpers'
import { filterByQuickSearch } from './listViewHelpers'
import { orderCustomAgents } from './listOrdering'
import type { AgentTemplate, CustomAgent } from '../types/Agent'
import { CustomMcpServerTransportType, type McpServer } from '../types/Mcp'
import type { OAuth } from '../types/OAuth'
import type { Token } from '../types/Token'
import type { Tool } from '../types/Tool'

const agent = (
  id: string,
  name: string,
  enabled: boolean,
  tags: string[] = [],
  description: Record<string, string> = {}
): CustomAgent =>
  ({
    id,
    name: { en: name },
    description,
    enabled,
    tags,
  }) as unknown as CustomAgent

const agents = [
  agent('support-bot', 'Support bot', true, ['support', 'chat'], {
    en: 'Answers customer tickets',
    de: 'Beantwortet Kundentickets',
  }),
  agent('fraud-check', 'Fraud check', false, ['risk']),
  agent('order-helper', 'Order helper', true, ['commerce']),
  agent('legacy-faq', 'Legacy FAQ', false),
]

const ids = (items: readonly { id: string }[]) => items.map((item) => item.id)

describe('agent quick search', () => {
  it('matches the ID, the name, any language of the description and a tag', () => {
    expect(
      ids(filterByQuickSearch(agents, 'FRAUD-', agentSearchValues))
    ).toEqual(['fraud-check'])
    expect(
      ids(filterByQuickSearch(agents, 'order h', agentSearchValues))
    ).toEqual(['order-helper'])
    expect(
      ids(filterByQuickSearch(agents, 'kundentickets', agentSearchValues))
    ).toEqual(['support-bot'])
    expect(ids(filterByQuickSearch(agents, 'risk', agentSearchValues))).toEqual(
      ['fraud-check']
    )
  })

  it('applies to predefined templates as well', () => {
    const templates = [
      {
        id: 'tpl-complaints',
        name: { en: 'Complaints' },
        description: {},
        tags: [],
      },
      {
        id: 'tpl-returns',
        name: { en: 'Returns' },
        description: {},
        tags: ['b2b'],
      },
    ] as unknown as AgentTemplate[]
    expect(
      ids(filterByQuickSearch(templates, 'B2B', agentSearchValues))
    ).toEqual(['tpl-returns'])
  })

  it('returns nothing for a term no agent contains', () => {
    expect(filterByQuickSearch(agents, 'invoice', agentSearchValues)).toEqual(
      []
    )
  })

  it('finds an agent beyond the 60th entry of a long list', () => {
    const many = [
      ...Array.from({ length: 70 }, (_, index) =>
        agent(`agent-${index}`, `Agent ${index}`, true)
      ),
      agent('needle', 'Needle in the list', true),
    ]
    expect(ids(filterByQuickSearch(many, 'needle', agentSearchValues))).toEqual(
      ['needle']
    )
  })
})

describe('quick search on the other lists', () => {
  it('matches tools by ID and name', () => {
    const tools = [
      { id: 'slack-1', name: 'Customer Slack', type: 'slack' },
      { id: 'rag-1', name: 'Products', type: 'rag_emporix' },
    ] as Tool[]
    expect(
      ids(filterByQuickSearch(tools, 'customer', toolSearchValues))
    ).toEqual(['slack-1'])
    expect(ids(filterByQuickSearch(tools, 'rag-', toolSearchValues))).toEqual([
      'rag-1',
    ])
  })

  it('matches MCP servers by ID and name', () => {
    const servers = [
      { id: 'erp', name: 'ERP bridge' },
      { id: 'crm', name: 'CRM' },
    ] as McpServer[]
    expect(
      ids(filterByQuickSearch(servers, 'bridge', mcpSearchValues))
    ).toEqual(['erp'])
  })

  it('matches OAuth clients by ID, client ID and URL', () => {
    const oauths = [
      { id: 'o1', clientId: 'shop-client', url: 'https://auth.example.com' },
      { id: 'o2', clientId: 'erp-client', url: 'https://login.erp.io' },
    ] as OAuth[]
    expect(
      ids(filterByQuickSearch(oauths, 'erp.io', oauthSearchValues))
    ).toEqual(['o2'])
    expect(ids(filterByQuickSearch(oauths, 'SHOP', oauthSearchValues))).toEqual(
      ['o1']
    )
  })

  it('matches tokens by ID and name', () => {
    const tokens: Token[] = [
      { id: 'openai-key', name: 'OpenAI' },
      { id: 'slack-bot', name: 'Slack bot token' },
    ]
    expect(
      ids(filterByQuickSearch(tokens, 'openai', tokenSearchValues))
    ).toEqual(['openai-key'])
  })
})

describe('agent table', () => {
  const rows = orderCustomAgents(agents, 'en').map((item) =>
    toAgentListRow(item, 'en')
  )

  it('builds rows with name, joined tags and status', () => {
    expect(toAgentListRow(agents[0], 'en')).toMatchObject({
      id: 'support-bot',
      name: 'Support bot',
      tags: 'support, chat',
      status: 'active',
    })
  })

  it('keeps the enabled-first order without a sort in the URL', () => {
    const query = parseListQuery('?view=table', AGENTS_LIST_CONFIG)
    expect(
      ids(applyListTableQuery(rows, query, AGENTS_LIST_CONFIG).rows)
    ).toEqual(['order-helper', 'support-bot', 'fraud-check', 'legacy-faq'])
  })

  it('filters by status and a text column from the URL', () => {
    const query = parseListQuery(
      '?view=table&f.status=inactive&f.tags=ris',
      AGENTS_LIST_CONFIG
    )
    expect(
      ids(applyListTableQuery(rows, query, AGENTS_LIST_CONFIG).rows)
    ).toEqual(['fraud-check'])
  })

  it('sorts and pages from the URL', () => {
    const search = writeListQuery('?view=table', AGENTS_LIST_CONFIG, {
      sortField: 'name',
      sortOrder: -1,
    })
    expect(search).toBe('?view=table&sort=name%3ADESC')
    const query = parseListQuery(search, AGENTS_LIST_CONFIG)
    expect(
      ids(applyListTableQuery(rows, query, AGENTS_LIST_CONFIG).rows)
    ).toEqual(['support-bot', 'order-helper', 'legacy-faq', 'fraud-check'])
  })

  it('falls back to the defaults for values the URL must not carry', () => {
    expect(
      parseListQuery(
        '?view=table&sort=llm:ASC&f.status=paused&rows=7',
        AGENTS_LIST_CONFIG
      )
    ).toMatchObject({ sortField: null, filters: {}, rows: 10, page: 1 })
  })
})

describe('predefined agents table', () => {
  const template = {
    id: 'tpl-support',
    name: { en: 'Support template' },
    description: { en: 'Starter' },
    enabled: false,
    tags: ['support'],
  } as unknown as AgentTemplate

  it('builds template rows like agent rows', () => {
    expect(toAgentListRow(template, 'en')).toMatchObject({
      id: 'tpl-support',
      name: 'Support template',
      tags: 'support',
      status: 'inactive',
      entity: template,
    })
  })

  it('has the agent columns without status under its own URL keys', () => {
    expect(TEMPLATES_LIST_CONFIG).toEqual({
      filters: AGENTS_LIST_CONFIG.filters.filter(
        (filter) => filter.field !== 'status'
      ),
      sortFields: ['name', 'id', 'tags'],
      keyPrefix: 'tpl.',
    })
    const search =
      '?view=table&f.status=active&tpl.f.status=inactive&tpl.f.tags=risk&tpl.sort=status:DESC'
    const templates = parseListQuery(search, TEMPLATES_LIST_CONFIG)
    expect(templates.filters).toEqual({ tags: 'risk' })
    expect(templates.sortField).toBeNull()
    expect(parseListQuery(search, AGENTS_LIST_CONFIG).filters).toEqual({
      status: 'active',
    })
  })
})

describe('row builders of the other lists', () => {
  it('builds tool rows with type and status', () => {
    expect(
      toToolListRow({
        id: 't1',
        name: 'Products',
        type: 'rag_emporix',
        config: {},
        enabled: false,
      })
    ).toMatchObject({ id: 't1', type: 'rag_emporix', status: 'inactive' })
  })

  it('builds MCP rows typed by dynamic or transport', () => {
    const custom = {
      id: 'm1',
      name: 'ERP',
      transport: CustomMcpServerTransportType.SSE,
    } as McpServer
    const dynamic = { ...custom, id: 'm2', type: 'dynamic' } as McpServer
    expect(mcpTypeOf(custom)).toBe('sse')
    expect(mcpTypeOf(dynamic)).toBe('dynamic')
    expect(toMcpListRow(dynamic)).toMatchObject({
      type: 'dynamic',
      status: 'active',
    })
  })

  it('builds OAuth and token rows', () => {
    expect(
      toOAuthListRow({
        id: 'o1',
        url: 'https://auth.example.com',
        clientId: 'shop',
        enabled: false,
      } as OAuth)
    ).toMatchObject({ clientId: 'shop', status: 'inactive' })
    expect(toTokenListRow({ id: 'k1', name: 'Key' })).toMatchObject({
      id: 'k1',
      name: 'Key',
    })
  })

  it('accepts the type filters each list offers', () => {
    expect(parseListQuery('?f.type=teams', TOOLS_LIST_CONFIG).filters).toEqual({
      type: 'teams',
    })
    expect(
      parseListQuery('?f.type=streamable_http', MCP_LIST_CONFIG).filters
    ).toEqual({ type: 'streamable_http' })
    expect(
      parseListQuery('?f.clientId=shop&f.status=active', OAUTH_LIST_CONFIG)
        .filters
    ).toEqual({ clientId: 'shop', status: 'active' })
    expect(
      parseListQuery('?f.status=active', TOKENS_LIST_CONFIG).filters
    ).toEqual({})
  })
})
