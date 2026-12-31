import { getLocalizedValue } from './agentHelpers'
import { isDynamicMcpServer } from './mcpHelpers'
import {
  LIST_STATUS_OPTIONS,
  statusOf,
  type ListQueryConfig,
} from './listQuery.helpers'
import type { AgentTemplate, CustomAgent } from '../types/Agent'
import type { McpServer } from '../types/Mcp'
import type { OAuth } from '../types/OAuth'
import type { Token } from '../types/Token'
import type { Tool } from '../types/Tool'

const STATUS_FILTER = {
  field: 'status',
  kind: 'option',
  options: LIST_STATUS_OPTIONS,
} as const

export const TOOL_TYPE_VALUES = [
  'slack',
  'teams',
  'rag_custom',
  'rag_emporix',
  'search',
  'file',
  'documentation',
] as const

export const MCP_TYPE_VALUES = ['dynamic', 'sse', 'streamable_http'] as const

export const AGENTS_LIST_CONFIG: ListQueryConfig = {
  filters: [
    { field: 'name', kind: 'text' },
    { field: 'id', kind: 'text' },
    { field: 'tags', kind: 'text' },
    STATUS_FILTER,
  ],
  sortFields: ['name', 'id', 'tags', 'status'],
}

/**
 * The predefined agents table below My Agents: ID, name and tags (no status column), under its own
 * `tpl.` URL keys.
 */
export const TEMPLATES_LIST_CONFIG: ListQueryConfig = {
  filters: [
    { field: 'name', kind: 'text' },
    { field: 'id', kind: 'text' },
    { field: 'tags', kind: 'text' },
  ],
  sortFields: ['name', 'id', 'tags'],
  keyPrefix: 'tpl.',
}

export const TOOLS_LIST_CONFIG: ListQueryConfig = {
  filters: [
    { field: 'name', kind: 'text' },
    { field: 'id', kind: 'text' },
    { field: 'type', kind: 'option', options: TOOL_TYPE_VALUES },
    STATUS_FILTER,
  ],
  sortFields: ['name', 'id', 'type', 'status'],
}

export const MCP_LIST_CONFIG: ListQueryConfig = {
  filters: [
    { field: 'name', kind: 'text' },
    { field: 'id', kind: 'text' },
    { field: 'type', kind: 'option', options: MCP_TYPE_VALUES },
    STATUS_FILTER,
  ],
  sortFields: ['name', 'id', 'type', 'status'],
}

export const OAUTH_LIST_CONFIG: ListQueryConfig = {
  filters: [
    { field: 'id', kind: 'text' },
    { field: 'url', kind: 'text' },
    { field: 'clientId', kind: 'text' },
    STATUS_FILTER,
  ],
  sortFields: ['id', 'url', 'clientId', 'status'],
}

export const TOKENS_LIST_CONFIG: ListQueryConfig = {
  filters: [
    { field: 'id', kind: 'text' },
    { field: 'name', kind: 'text' },
  ],
  sortFields: ['id', 'name'],
}

export type AgentListRow<A extends CustomAgent | AgentTemplate = CustomAgent> =
  {
    readonly id: string
    readonly name: string
    readonly tags: string
    readonly status: string
    readonly entity: A
  }

export type TemplateListRow = AgentListRow<AgentTemplate>

export type ToolListRow = {
  readonly id: string
  readonly name: string
  readonly type: string
  readonly status: string
  readonly entity: Tool
}

export type McpListRow = {
  readonly id: string
  readonly name: string
  readonly type: string
  readonly status: string
  readonly entity: McpServer
}

export type OAuthListRow = {
  readonly id: string
  readonly url: string
  readonly clientId: string
  readonly status: string
  readonly entity: OAuth
}

export type TokenListRow = {
  readonly id: string
  readonly name: string
  readonly entity: Token
}

export const toAgentListRow = <A extends CustomAgent | AgentTemplate>(
  agent: A,
  language: string
): AgentListRow<A> => ({
  id: agent.id,
  name: getLocalizedValue(agent.name, language),
  tags: (agent.tags ?? []).join(', '),
  status: statusOf(agent.enabled),
  entity: agent,
})

export const toToolListRow = (tool: Tool): ToolListRow => ({
  id: tool.id,
  name: tool.name ?? '',
  type: tool.type,
  status: statusOf(tool.enabled),
  entity: tool,
})

export const mcpTypeOf = (server: McpServer): string =>
  isDynamicMcpServer(server) ? 'dynamic' : (server.transport ?? '')

export const toMcpListRow = (server: McpServer): McpListRow => ({
  id: server.id,
  name: server.name ?? '',
  type: mcpTypeOf(server),
  status: statusOf(server.enabled),
  entity: server,
})

export const toOAuthListRow = (oauth: OAuth): OAuthListRow => ({
  id: oauth.id,
  url: oauth.url ?? '',
  clientId: oauth.clientId ?? '',
  status: statusOf(oauth.enabled),
  entity: oauth,
})

export const toTokenListRow = (token: Token): TokenListRow => ({
  id: token.id,
  name: token.name ?? '',
  entity: token,
})

/** Quick-search fields: ID, name and description in every language, tags. */
export const agentSearchValues = (
  agent: CustomAgent | AgentTemplate
): readonly unknown[] => [agent.id, agent.name, agent.description, agent.tags]

export const toolSearchValues = (tool: Tool): readonly unknown[] => [
  tool.id,
  tool.name,
]

export const mcpSearchValues = (server: McpServer): readonly unknown[] => [
  server.id,
  server.name,
]

export const oauthSearchValues = (oauth: OAuth): readonly unknown[] => [
  oauth.id,
  oauth.clientId,
  oauth.url,
]

export const tokenSearchValues = (token: Token): readonly unknown[] => [
  token.id,
  token.name,
]
