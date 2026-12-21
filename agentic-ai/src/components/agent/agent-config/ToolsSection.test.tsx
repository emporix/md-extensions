import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18n from '../../../translations/i18n'
import { McpServer } from '../../../types/Agent'
import { toggleDomainTool } from '../../../utils/agentToolsHelpers'
import { ToolsSection } from './ToolsSection'

const renderTools = (mcpServers: McpServer[]): string =>
  renderToStaticMarkup(
    <ToolsSection
      mcpServers={mcpServers}
      nativeTools={[]}
      availableTools={[]}
      availableMcpServers={[]}
      toolsLoading={false}
      mcpServersLoading={false}
      onFieldChange={vi.fn()}
    />
  )

const warningEn = i18n.getFixedT('en')('tools_write_access_warning')
const warningDe = i18n.getFixedT('de')('tools_write_access_warning')

const readOnly: McpServer[] = [
  { type: 'predefined', domain: 'customer', tools: ['get-customer'] },
]
const predefinedWrite: McpServer[] = [
  {
    type: 'predefined',
    domain: 'customer',
    tools: ['get-customer', 'partial-update-customer'],
  },
]
const dynamicServer: McpServer[] = [
  { type: 'dynamic', mcpServer: { id: 'dyn-1' } },
]
const customServer: McpServer[] = [
  { type: 'custom', mcpServer: { id: 'custom-1' } },
]

describe('ToolsSection write-access warning', () => {
  it.each([
    ['predefined write tool', predefinedWrite],
    ['dynamic server', dynamicServer],
    ['custom server', customServer],
  ])('shows the warn message for %s', (_name, servers) => {
    const markup = renderTools(servers)
    expect(markup).toContain(warningEn)
    expect(markup).toContain('p-inline-message-warn')
  })

  it('hides the warning for a read-only agent but shows it for a write agent', () => {
    expect(renderTools(readOnly)).not.toContain(warningEn)
    expect(renderTools(predefinedWrite)).toContain(warningEn)
  })

  it('hides the warning for an empty agent but shows it for a write agent', () => {
    expect(renderTools([])).not.toContain(warningEn)
    expect(renderTools(customServer)).toContain(warningEn)
  })

  it('shows the warning after a write tool is selected and hides it after it is unselected', () => {
    const selectedRead = toggleDomainTool([], 'customer', 'get-customer', true)
    expect(renderTools(selectedRead)).not.toContain(warningEn)

    const selectedWrite = toggleDomainTool(
      selectedRead,
      'customer',
      'partial-update-customer',
      true
    )
    expect(renderTools(selectedWrite)).toContain(warningEn)

    const unselectedWrite = toggleDomainTool(
      selectedWrite,
      'customer',
      'partial-update-customer',
      false
    )
    expect(renderTools(unselectedWrite)).not.toContain(warningEn)
  })

  it('has a distinct German translation next to the rendered English warning', () => {
    const markup = renderTools(predefinedWrite)
    expect(markup).toContain(warningEn)
    expect(warningDe).toBeTruthy()
    expect(warningDe).not.toBe('tools_write_access_warning')
    expect(warningDe).not.toBe(warningEn)
  })
})
