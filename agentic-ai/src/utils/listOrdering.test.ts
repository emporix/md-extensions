import { describe, expect, it } from 'vitest'
import {
  orderCustomAgents,
  orderMcpServers,
  orderOAuths,
  orderTokens,
  orderTools,
} from './listOrdering'
import type { CustomAgent } from '../types/Agent'
import type { McpServer } from '../types/Mcp'
import type { OAuth } from '../types/OAuth'
import type { Token } from '../types/Token'
import type { Tool } from '../types/Tool'

const ids = (items: readonly { id: string }[]) => items.map((item) => item.id)

describe('orderCustomAgents', () => {
  const agent = (
    id: string,
    name: Record<string, string>,
    enabled: boolean
  ): CustomAgent => ({ id, name, enabled }) as unknown as CustomAgent

  const agents = [
    agent('b', { en: 'beta', de: 'Zeta' }, false),
    agent('a', { en: 'Alpha', de: 'Omega' }, false),
    agent('d', { en: 'delta', de: 'Delta' }, true),
    agent('c', { en: 'Charlie', de: 'Ypsilon' }, true),
  ]

  it('lists enabled agents first, each group alphabetical in the content language', () => {
    expect(ids(orderCustomAgents(agents, 'en'))).toEqual(['c', 'd', 'a', 'b'])
    expect(ids(orderCustomAgents(agents, 'de'))).toEqual(['d', 'c', 'a', 'b'])
  })

  it('does not change the input', () => {
    const original = structuredClone(agents)
    orderCustomAgents(agents, 'en')
    expect(agents).toEqual(original)
  })
})

describe('orderTools', () => {
  it('treats a tool without the enabled flag as enabled', () => {
    const tools = [
      { id: 'off', name: 'Alpha', enabled: false },
      { id: 'unset', name: 'Zulu' },
      { id: 'on', name: 'Mike', enabled: true },
    ] as Tool[]
    expect(ids(orderTools(tools))).toEqual(['on', 'unset', 'off'])
  })
})

describe('orderMcpServers', () => {
  it('lists enabled servers first, each group alphabetical', () => {
    const servers = [
      { id: '1', name: 'b-server', enabled: false },
      { id: '2', name: 'A-server', enabled: false },
      { id: '3', name: 'z-server', enabled: true },
    ] as McpServer[]
    expect(ids(orderMcpServers(servers))).toEqual(['3', '2', '1'])
  })
})

describe('orderOAuths', () => {
  it('orders by the displayed client ID, enabled first', () => {
    const oauths = [
      { id: 'o1', clientId: 'zeta', enabled: true },
      { id: 'o2', clientId: '', enabled: true },
      { id: 'o3', clientId: 'alpha', enabled: false },
    ] as OAuth[]
    expect(ids(orderOAuths(oauths))).toEqual(['o2', 'o1', 'o3'])
  })
})

describe('orderTokens', () => {
  it('orders tokens alphabetically by name', () => {
    const tokens: Token[] = [
      { id: 't1', name: 'slack bot' },
      { id: 't2', name: 'Anthropic key' },
      { id: 't3', name: '' },
    ]
    expect(ids(orderTokens(tokens))).toEqual(['t2', 't1', 't3'])
  })
})
