import { McpServer } from '../types/Mcp'
import { AppState } from '../types/common'
import { buildMcpServerUpsertPayload } from '../utils/mcpHelpers'
import { fetchAllListPages } from '../utils/listPaging'
import { toServiceError } from '../utils/errorHelpers'
import { ApiClient } from './apiClient'

const getApiClient = (appState: AppState): ApiClient => new ApiClient(appState)

export const getMcpServers = async (
  appState: AppState
): Promise<McpServer[]> => {
  try {
    const api = getApiClient(appState)
    return await fetchAllListPages(
      (path) => api.get<McpServer[]>(path),
      `/ai-service/${appState.tenant}/agentic/mcp-servers`
    )
  } catch (error) {
    throw toServiceError(error, 'Failed to load MCP servers')
  }
}

export const getMcpServer = async (
  appState: AppState,
  mcpServerId: string
): Promise<McpServer> => {
  const api = getApiClient(appState)
  return await api.get<McpServer>(
    `/ai-service/${appState.tenant}/agentic/mcp-servers/${mcpServerId}`
  )
}

export const upsertMcpServer = async (
  appState: AppState,
  mcpServer: McpServer
): Promise<McpServer> => {
  try {
    const api = getApiClient(appState)
    const payload = buildMcpServerUpsertPayload(mcpServer)
    const saved = await api.put<McpServer>(
      `/ai-service/${appState.tenant}/agentic/mcp-servers/${mcpServer.id}`,
      payload
    )
    return saved
  } catch (error) {
    throw toServiceError(error, 'Failed to save MCP server')
  }
}

export const patchMcpServer = async (
  appState: AppState,
  mcpServerId: string,
  patches: Array<{ op: string; path: string; value: unknown }>,
  force?: boolean
): Promise<McpServer> => {
  try {
    const api = getApiClient(appState)
    const url = `/ai-service/${appState.tenant}/agentic/mcp-servers/${mcpServerId}${force ? '?force=true' : ''}`
    const patched = await api.patch<McpServer>(url, patches)
    return patched
  } catch (error) {
    throw toServiceError(error, 'Failed to patch MCP server')
  }
}

export const deleteMcpServer = async (
  appState: AppState,
  mcpServerId: string,
  force?: boolean
): Promise<void> => {
  try {
    const api = getApiClient(appState)
    const url = `/ai-service/${appState.tenant}/agentic/mcp-servers/${mcpServerId}${force ? '?force=true' : ''}`
    await api.delete(url)
  } catch (error) {
    throw toServiceError(error, 'Failed to delete MCP server')
  }
}
