import { describe, it, expect } from 'vitest'
import {
  formatDomainSectionTitle,
  getDomainSectionTags,
  EMPORIX_DOCUMENTATION_TOOL_ID,
  FILE_GENERATOR_TOOL_ID,
  getNativeToolSearchValues,
  getNativeToolSectionTags,
  getNativeToolTags,
  agentCanWrite,
  isReadOnlyToolName,
  withBuiltinTools,
  getPredefinedMcpForDomain,
  getSelectedDomainTools,
  getSelectedDynamicMcpTools,
  formatManagedMcpServerLabel,
  hasManagedMcpAttachmentsChanged,
  isManagedMcpAttached,
  normalizeManagedMcpAttachments,
  toggleDomainTool,
  toggleDynamicMcpTool,
  toggleManagedMcpServer,
  toggleNativeTool,
} from './agentToolsHelpers'
import { McpServer, NativeTool } from '../types/Agent'
import { READ_ONLY_TOOL_PREFIXES } from './constants'

const orderMcp: McpServer = {
  type: 'predefined',
  domain: 'order',
  tools: ['get-order', 'get-orders'],
}

const customMcp: McpServer = {
  type: 'custom',
  mcpServer: { id: 'custom-1' },
}

describe('agentToolsHelpers', () => {
  it('getPredefinedMcpForDomain returns matching predefined server', () => {
    expect(getPredefinedMcpForDomain([orderMcp, customMcp], 'order')).toEqual(
      orderMcp
    )
    expect(getPredefinedMcpForDomain([customMcp], 'order')).toBeUndefined()
  })

  it('getSelectedDomainTools returns tools or empty array', () => {
    expect(getSelectedDomainTools([orderMcp], 'order')).toEqual([
      'get-order',
      'get-orders',
    ])
    expect(getSelectedDomainTools([], 'order')).toEqual([])
  })

  it('toggleDomainTool adds tool to new domain entry', () => {
    const result = toggleDomainTool([], 'customer', 'get-customer', true)
    expect(result).toEqual([
      {
        type: 'predefined',
        domain: 'customer',
        tools: ['get-customer'],
      },
    ])
  })

  it('toggleDomainTool adds tool to existing domain entry', () => {
    const result = toggleDomainTool([orderMcp], 'order', 'create-return', true)
    expect(result).toEqual([
      {
        type: 'predefined',
        domain: 'order',
        tools: ['create-return', 'get-order', 'get-orders'],
      },
    ])
  })

  it('toggleDomainTool removes tool and deletes entry when empty', () => {
    const singleToolMcp: McpServer = {
      type: 'predefined',
      domain: 'order',
      tools: ['get-order'],
    }
    const result = toggleDomainTool(
      [singleToolMcp],
      'order',
      'get-order',
      false
    )
    expect(result).toEqual([])
  })

  it('toggleDomainTool does not mutate original mcpServers', () => {
    const original: McpServer[] = [orderMcp]
    const originalCopy = structuredClone(original)
    toggleDomainTool(original, 'order', 'create-return', true)
    expect(original).toEqual(originalCopy)
  })

  it('toggleNativeTool adds and removes native tools', () => {
    const initial: NativeTool[] = [{ id: 'tool-a' }]
    const added = toggleNativeTool(initial, 'tool-b', true)
    expect(added).toEqual([{ id: 'tool-a' }, { id: 'tool-b' }])

    const removed = toggleNativeTool(added, 'tool-a', false)
    expect(removed).toEqual([{ id: 'tool-b' }])
  })

  it('toggleNativeTool does not mutate original nativeTools', () => {
    const original: NativeTool[] = [{ id: 'tool-a' }]
    const originalCopy = structuredClone(original)
    toggleNativeTool(original, 'tool-b', true)
    expect(original).toEqual(originalCopy)
  })

  it('toggleManagedMcpServer attaches and detaches custom servers', () => {
    expect(isManagedMcpAttached([], 'custom-1')).toBe(false)

    const attached = toggleManagedMcpServer([], 'custom-1', true, 'custom')
    expect(isManagedMcpAttached(attached, 'custom-1')).toBe(true)
    expect(attached).toEqual([
      {
        type: 'custom',
        mcpServer: { id: 'custom-1' },
      },
    ])

    const detached = toggleManagedMcpServer(
      attached,
      'custom-1',
      false,
      'custom'
    )
    expect(detached).toEqual([])
  })

  it('toggleManagedMcpServer attaches dynamic servers without tools', () => {
    const attached = toggleManagedMcpServer([], 'dyn-1', true, 'dynamic')
    expect(attached).toEqual([
      {
        type: 'dynamic',
        mcpServer: { id: 'dyn-1' },
      },
    ])
  })

  it('getSelectedDynamicMcpTools returns all enabled tools when tools omitted', () => {
    const attached = toggleManagedMcpServer([], 'dyn-1', true, 'dynamic')
    const catalog = ['alpha', 'beta']
    expect(getSelectedDynamicMcpTools(attached, 'dyn-1', catalog)).toEqual(
      catalog
    )
  })

  it('getSelectedDynamicMcpTools returns all enabled tools for custom-typed attached ref', () => {
    const attached: McpServer[] = [
      { type: 'custom', mcpServer: { id: 'dyn-1' } },
    ]
    const catalog = ['alpha', 'beta']
    expect(getSelectedDynamicMcpTools(attached, 'dyn-1', catalog)).toEqual(
      catalog
    )
  })

  it('getSelectedDynamicMcpTools intersects subset with catalog', () => {
    const attached: McpServer[] = [
      {
        type: 'dynamic',
        mcpServer: { id: 'dyn-1' },
        tools: ['alpha', 'removed-from-catalog'],
      },
    ]
    expect(
      getSelectedDynamicMcpTools(attached, 'dyn-1', ['alpha', 'beta'])
    ).toEqual(['alpha'])
  })

  it('toggleDynamicMcpTool writes subset and omits tools when all selected', () => {
    const catalog = ['alpha', 'beta']
    const attached = toggleManagedMcpServer([], 'dyn-1', true, 'dynamic')
    const subset = toggleDynamicMcpTool(
      attached,
      'dyn-1',
      'alpha',
      false,
      catalog
    )
    expect(subset).toEqual([
      {
        type: 'dynamic',
        mcpServer: { id: 'dyn-1' },
        tools: ['beta'],
      },
    ])

    const allSelected = toggleDynamicMcpTool(
      subset,
      'dyn-1',
      'alpha',
      true,
      catalog
    )
    expect(allSelected).toEqual([
      {
        type: 'dynamic',
        mcpServer: { id: 'dyn-1' },
      },
    ])
  })

  it('toggleDynamicMcpTool on custom-typed ref upgrades to dynamic without wiping selection', () => {
    const catalog = ['alpha', 'beta']
    const attached: McpServer[] = [
      { type: 'custom', mcpServer: { id: 'dyn-1' } },
    ]
    const subset = toggleDynamicMcpTool(
      attached,
      'dyn-1',
      'alpha',
      false,
      catalog
    )
    expect(subset).toEqual([
      {
        type: 'dynamic',
        mcpServer: { id: 'dyn-1' },
        tools: ['beta'],
      },
    ])
  })

  it('toggleDynamicMcpTool keeps attachment when last tool is unchecked', () => {
    const catalog = ['alpha']
    const attached = toggleManagedMcpServer([], 'dyn-1', true, 'dynamic')
    const unchanged = toggleDynamicMcpTool(
      attached,
      'dyn-1',
      'alpha',
      false,
      catalog
    )
    expect(unchanged).toEqual(attached)
  })

  it('normalizeManagedMcpAttachments upgrades custom refs to dynamic', () => {
    const result = normalizeManagedMcpAttachments(
      [{ type: 'custom', mcpServer: { id: 'dyn-1' } }],
      [{ id: 'dyn-1', type: 'dynamic' }]
    )
    expect(result).toEqual([{ type: 'dynamic', mcpServer: { id: 'dyn-1' } }])
  })

  it('normalizeManagedMcpAttachments downgrades dynamic to custom and strips tools', () => {
    const result = normalizeManagedMcpAttachments(
      [
        {
          type: 'dynamic',
          mcpServer: { id: 'custom-1' },
          tools: ['alpha'],
        },
      ],
      [{ id: 'custom-1', type: 'custom' }]
    )
    expect(result).toEqual([{ type: 'custom', mcpServer: { id: 'custom-1' } }])
  })

  it('normalizeManagedMcpAttachments does not mutate original mcpServers', () => {
    const original: McpServer[] = [
      { type: 'custom', mcpServer: { id: 'dyn-1' } },
    ]
    const originalCopy = structuredClone(original)
    normalizeManagedMcpAttachments(original, [{ id: 'dyn-1', type: 'dynamic' }])
    expect(original).toEqual(originalCopy)
  })

  it('hasManagedMcpAttachmentsChanged detects type and tools changes', () => {
    const current: McpServer[] = [
      { type: 'custom', mcpServer: { id: 'dyn-1' } },
    ]
    const next: McpServer[] = [{ type: 'dynamic', mcpServer: { id: 'dyn-1' } }]
    expect(hasManagedMcpAttachmentsChanged(current, next)).toBe(true)
    expect(hasManagedMcpAttachmentsChanged(current, current)).toBe(false)
  })

  it('formatManagedMcpServerLabel appends tool names in brackets for dynamic MCP', () => {
    expect(
      formatManagedMcpServerLabel('Orders MCP', ['alpha', 'beta'], true)
    ).toBe('Orders MCP (alpha, beta)')
    expect(formatManagedMcpServerLabel('Custom MCP', [], true)).toBe(
      'Custom MCP'
    )
    expect(formatManagedMcpServerLabel('Custom MCP', ['alpha'], false)).toBe(
      'Custom MCP'
    )
  })

  it('formatDomainSectionTitle uses domain name', () => {
    expect(formatDomainSectionTitle('order')).toBe('Order Domain Tools')
  })

  it('getDomainSectionTags returns configured tags', () => {
    expect(getDomainSectionTags('order')).toEqual([
      'Order',
      'Return',
      'Invoice',
    ])
    expect(getDomainSectionTags('product')).toEqual([
      'Product',
      'Catalog',
      'Brand',
      'Label',
      'Category',
      'Price',
      'Availability',
    ])
    expect(getDomainSectionTags('customer')).toEqual([
      'Customer',
      'Legal Entity',
      'Location',
      'Email',
    ])
  })

  it('getNativeToolSectionTags maps tool types', () => {
    const tags = getNativeToolSectionTags([
      { id: '1', name: 'Slack', type: 'slack', config: {} },
      { id: '2', name: 'RAG', type: 'rag_emporix', config: {} },
    ])
    expect(tags).toEqual(['RAG Tools', 'Slack'])
  })

  it('getNativeToolTags maps individual tool types', () => {
    expect(getNativeToolTags({ type: 'slack' })).toEqual(['Slack'])
    expect(getNativeToolTags({ type: 'teams' })).toEqual(['Microsoft Teams'])
    expect(getNativeToolTags({ type: 'rag_custom' })).toEqual(['RAG Tools'])
    expect(getNativeToolTags({ type: 'file' })).toEqual(['file_generator'])
    expect(getNativeToolTags({ id: 'file_generator', type: 'file' })).toEqual([
      'file_generator',
    ])
    expect(getNativeToolTags({ type: 'documentation' })).toEqual([
      'emporix_documentation',
    ])
  })

  it('getNativeToolSearchValues finds the Emporix documentation tool', () => {
    expect(
      getNativeToolSearchValues({
        id: 'emporix_documentation',
        name: 'Emporix documentation',
        type: 'documentation',
      })
    ).toEqual([
      'emporix_documentation',
      'Emporix documentation',
      'documentation',
      'GitBook',
    ])
  })

  it('getNativeToolSearchValues includes the file generator id and runtime names', () => {
    expect(
      getNativeToolSearchValues({
        id: 'file_generator',
        name: 'Built-in file generator',
        type: 'file',
      })
    ).toEqual([
      'file_generator',
      'Built-in file generator',
      'create_downloadable_file',
      'inspect_attached_file',
    ])
  })

  it('withBuiltinTools adds the file generator and Emporix documentation and hides catalog copies', () => {
    const tools = withBuiltinTools(
      [
        { id: 'slack-1', name: 'Slack', type: 'slack', config: {} },
        { id: 'files', name: 'Files', type: 'file', config: {} },
        { id: 'docs', name: 'Docs', type: 'documentation', config: {} },
      ],
      { file: 'File', documentation: 'Emporix documentation' }
    )

    expect(tools.map((tool) => tool.id)).toEqual([
      'slack-1',
      FILE_GENERATOR_TOOL_ID,
      EMPORIX_DOCUMENTATION_TOOL_ID,
    ])
    expect(tools[1]).toMatchObject({
      type: 'file',
      name: 'File',
      enabled: true,
    })
    expect(tools[2]).toMatchObject({
      type: 'documentation',
      name: 'Emporix documentation',
      config: {},
      enabled: true,
    })
  })

  it('toggleNativeTool sends the Emporix documentation id', () => {
    expect(toggleNativeTool([], EMPORIX_DOCUMENTATION_TOOL_ID, true)).toEqual([
      { id: 'emporix_documentation' },
    ])
  })
})

describe('COP-7802 write-access rule', () => {
  it('pins READ_ONLY_TOOL_PREFIXES to the shared prefix list', () => {
    expect([...READ_ONLY_TOOL_PREFIXES]).toEqual([
      'get-',
      'list-',
      'search-',
      'check-',
      'describe-',
      'preview-',
      'sample-',
      'match-',
    ])
  })

  it.each([
    'get-customer',
    'list-orders',
    'search-products',
    'check-stock',
    'describe-type',
    'preview-price',
    'sample-data',
    'match-customer',
  ])('isReadOnlyToolName treats %s as read-only', (name) => {
    expect(isReadOnlyToolName(name)).toBe(true)
  })

  it.each([
    'partial-update-customer',
    'checkout',
    'generate-stream-mappings',
    'getcustomer',
  ])('isReadOnlyToolName treats %s as a write tool', (name) => {
    expect(isReadOnlyToolName(name)).toBe(false)
  })

  const cases: Array<[string, McpServer[], boolean]> = [
    [
      'predefined write tool',
      [
        {
          type: 'predefined',
          domain: 'customer',
          tools: ['get-customer', 'partial-update-customer'],
        },
      ],
      true,
    ],
    [
      'predefined read-only',
      [
        {
          type: 'predefined',
          domain: 'customer',
          tools: ['get-customer', 'list-customers', 'search-customers'],
        },
      ],
      false,
    ],
    [
      'predefined empty tools',
      [{ type: 'predefined', domain: 'customer', tools: [] }],
      true,
    ],
    ['custom server', [{ ...customMcp, tools: ['get-thing'] }], true],
    [
      'dynamic server',
      [{ type: 'dynamic', mcpServer: { id: 'dyn-1' }, tools: ['get-thing'] }],
      true,
    ],
    [
      'mixed read-only predefined + dynamic',
      [
        { type: 'predefined', domain: 'customer', tools: ['get-customer'] },
        { type: 'dynamic', mcpServer: { id: 'dyn-1' }, tools: ['get-thing'] },
      ],
      true,
    ],
    ['no servers', [], false],
  ]

  it.each(cases)('agentCanWrite: %s', (_name, servers, expected) => {
    expect(agentCanWrite(servers)).toBe(expected)
  })

  // TS-only: McpServer.tools is optional here; the Python model always has a list.
  it('agentCanWrite treats a predefined server without a tools list as write', () => {
    expect(agentCanWrite([{ type: 'predefined', domain: 'customer' }])).toBe(
      true
    )
  })

  it.each([
    ['missing type', { domain: 'customer' }],
    ['empty type', { type: '', domain: 'customer' }],
    ['unknown type', { type: 'future-kind' }],
  ])('agentCanWrite treats a server with %s as write', (_name, server) => {
    expect(agentCanWrite([server as unknown as McpServer])).toBe(true)
  })

  it('agentCanWrite follows toggleDomainTool add and remove', () => {
    const readOnly = toggleDomainTool([], 'customer', 'get-customer', true)
    expect(agentCanWrite(readOnly)).toBe(false)

    const withWrite = toggleDomainTool(
      readOnly,
      'customer',
      'partial-update-customer',
      true
    )
    expect(agentCanWrite(withWrite)).toBe(true)

    const removed = toggleDomainTool(
      withWrite,
      'customer',
      'partial-update-customer',
      false
    )
    expect(agentCanWrite(removed)).toBe(false)
  })
})
