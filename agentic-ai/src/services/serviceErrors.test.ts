import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppState } from '../types/common'
import { CustomMcpServerTransportType, McpServer } from '../types/Mcp'
import { Tool } from '../types/Tool'

const api = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('./apiClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./apiClient')>()),
  ApiClient: class MockApiClient {
    get = api.get
    put = api.put
    patch = api.patch
    delete = api.delete
  },
}))

import { ApiClientError } from './apiClient'
import {
  deleteMcpServer,
  getMcpServers,
  patchMcpServer,
  upsertMcpServer,
} from './mcpService'
import { deleteTool, getTools, patchTool, updateTool } from './toolsService'

const appState: AppState = {
  tenant: 'testtenant',
  token: 'token',
  language: 'en',
  contentLanguage: 'en',
}

const tool: Tool = { id: 'slack', name: 'Slack', type: 'slack', config: {} }
const mcpServer: McpServer = {
  id: 'erp',
  name: 'ERP',
  type: 'custom',
  transport: CustomMcpServerTransportType.STREAMABLE_HTTP,
  config: { url: 'https://erp.example.com/mcp' },
}
const disablePatch = [{ op: 'REPLACE', path: '/enabled', value: false }]

const calls = [
  {
    name: 'disable a tool',
    method: api.patch,
    run: () => patchTool(appState, 'slack', disablePatch),
    fallback: 'Failed to patch tool',
  },
  {
    name: 'delete a tool',
    method: api.delete,
    run: () => deleteTool(appState, 'slack'),
    fallback: 'Failed to delete tool',
  },
  {
    name: 'save a tool',
    method: api.put,
    run: () => updateTool(appState, tool),
    fallback: 'Failed to update tool',
  },
  {
    name: 'list tools',
    method: api.get,
    run: () => getTools(appState),
    fallback: 'Failed to fetch tools',
  },
  {
    name: 'disable an MCP server',
    method: api.patch,
    run: () => patchMcpServer(appState, 'erp', disablePatch),
    fallback: 'Failed to patch MCP server',
  },
  {
    name: 'delete an MCP server',
    method: api.delete,
    run: () => deleteMcpServer(appState, 'erp'),
    fallback: 'Failed to delete MCP server',
  },
  {
    name: 'save an MCP server',
    method: api.put,
    run: () => upsertMcpServer(appState, mcpServer),
    fallback: 'Failed to save MCP server',
  },
  {
    name: 'list MCP servers',
    method: api.get,
    run: () => getMcpServers(appState),
    fallback: 'Failed to load MCP servers',
  },
] as const

beforeEach(() => {
  vi.clearAllMocks()
})

describe('tool and MCP service errors', () => {
  it.each(calls)(
    'keeps the force flag of the service answer when you $name',
    async ({ method, run }) => {
      const apiError = new ApiClientError(
        'Still used by an agent',
        409,
        undefined,
        false,
        true
      )
      method.mockRejectedValue(apiError)

      const rejection = await run().catch((error: unknown) => error)

      expect(rejection).toBe(apiError)
      expect(rejection).toMatchObject({ force: true })
    }
  )

  it.each(calls)(
    'reports the fallback message when a call to $name fails without an Error',
    async ({ method, run, fallback }) => {
      method.mockRejectedValue('connection reset')

      await expect(run()).rejects.toThrow(fallback)
    }
  )
})
