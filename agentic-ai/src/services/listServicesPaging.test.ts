import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppState } from '../types/common'

const { mockGet } = vi.hoisted(() => ({
  mockGet: vi.fn(),
}))

vi.mock('./apiClient', () => ({
  ApiClient: class MockApiClient {
    get = mockGet
  },
}))

import { getAgentTemplates, getCustomAgents } from './agentService'
import { getMcpServers } from './mcpService'
import { getOAuths } from './oauthService'
import { getTokens } from './tokensService'
import { getTokens as getToolTokens, getTools } from './toolsService'

const appState: AppState = {
  tenant: 'testtenant',
  token: 'token',
  language: 'en',
  contentLanguage: 'en',
}

const makeEntries = (from: number, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `entry-${String(from + index).padStart(4, '0')}`,
  }))

const listCalls = [
  { name: 'custom agents', path: 'agents', load: getCustomAgents },
  { name: 'agent templates', path: 'templates', load: getAgentTemplates },
  { name: 'tools', path: 'tools', load: getTools },
  { name: 'MCP servers', path: 'mcp-servers', load: getMcpServers },
  { name: 'OAuth clients', path: 'oauths', load: getOAuths },
  { name: 'tokens', path: 'tokens', load: getTokens },
  { name: 'tokens for tools', path: 'tokens', load: getToolTokens },
] as const

describe.each(listCalls)('$name list', ({ path, load }) => {
  beforeEach(() => {
    mockGet.mockReset()
  })

  it('loads more than 60 entries with one request of 500 sorted by id', async () => {
    mockGet.mockResolvedValueOnce(makeEntries(0, 75))

    const entries = await load(appState)

    expect(entries).toHaveLength(75)
    expect(mockGet).toHaveBeenCalledTimes(1)
    expect(mockGet).toHaveBeenCalledWith(
      `/ai-service/testtenant/agentic/${path}?pageSize=500&pageNumber=1&sort=id%3AASC`
    )
  })

  it('requests the next page after a full page and lists every entry once', async () => {
    mockGet
      .mockResolvedValueOnce(makeEntries(0, 500))
      .mockResolvedValueOnce([...makeEntries(499, 1), ...makeEntries(500, 20)])

    const entries = await load(appState)

    expect(entries).toHaveLength(520)
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(520)
    expect(mockGet).toHaveBeenNthCalledWith(
      2,
      `/ai-service/testtenant/agentic/${path}?pageSize=500&pageNumber=2&sort=id%3AASC`
    )
  })
})
