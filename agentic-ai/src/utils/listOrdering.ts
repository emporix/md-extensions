import { getLocalizedValue } from './agentHelpers'
import { getOAuthDisplayName } from './oauthHelpers'
import { sortEnabledFirstByName } from './listViewHelpers'
import type { CustomAgent } from '../types/Agent'
import type { McpServer } from '../types/Mcp'
import type { OAuth } from '../types/OAuth'
import type { Token } from '../types/Token'
import type { Tool } from '../types/Tool'

const isEnabled = (entity: { readonly enabled?: boolean }): boolean =>
  entity.enabled !== false

export const orderCustomAgents = (
  agents: readonly CustomAgent[],
  language: string
): CustomAgent[] =>
  sortEnabledFirstByName(
    agents,
    (agent) => getLocalizedValue(agent.name, language),
    isEnabled
  )

export const orderTools = (tools: readonly Tool[]): Tool[] =>
  sortEnabledFirstByName(tools, (tool) => tool.name ?? '', isEnabled)

export const orderMcpServers = (servers: readonly McpServer[]): McpServer[] =>
  sortEnabledFirstByName(servers, (server) => server.name ?? '', isEnabled)

export const orderOAuths = (oauths: readonly OAuth[]): OAuth[] =>
  sortEnabledFirstByName(oauths, getOAuthDisplayName, isEnabled)

export const orderTokens = (tokens: readonly Token[]): Token[] =>
  sortEnabledFirstByName(tokens, (token) => token.name || token.id)
