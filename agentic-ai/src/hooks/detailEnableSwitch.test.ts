import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '../test-utils/hookHarness'

/**
 * The detail enable switch (Scenarios 12–14) lives in hooks. They run on the
 * synchronous hook harness (src/test-utils/hookHarness.ts), because vitest
 * runs in a node environment without a DOM.
 */

const toast = vi.hoisted(() => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
  showInfo: vi.fn(),
  showWarning: vi.fn(),
}))

const appState = vi.hoisted(() => ({
  tenant: 'tenant',
  token: 'token',
  language: 'en',
  contentLanguage: 'en',
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  const { hooks } = await import('../test-utils/hookHarness')
  return {
    ...actual,
    ...hooks,
    default: { ...actual, ...hooks },
  }
})

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string, options?: { message?: string }) =>
      options?.message ? `${key}: ${options.message}` : key,
  }),
}))

vi.mock('../contexts/ToastContext', () => ({ useToast: () => toast }))
vi.mock('../contexts/AppStateContext', () => ({ useAppState: () => appState }))
vi.mock('../contexts/AppliedGenerationContext', () => ({
  useAppliedGeneration: () => ({
    readAppliedGenerations: () => [],
    clearAppliedGenerations: vi.fn(),
  }),
}))

vi.mock('../services/agentService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/agentService')>()),
  upsertCustomAgent: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../services/mcpService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/mcpService')>()),
  upsertMcpServer: vi.fn().mockResolvedValue(undefined),
}))

import { useDetailEnableToggle } from './useDetailEnableToggle'
import { useAgentConfig } from './useAgentConfig'
import { useMcpConfig } from './useMcpConfig'
import { ApiClientError } from '../services/apiClient'
import { upsertCustomAgent } from '../services/agentService'
import { upsertMcpServer } from '../services/mcpService'
import { LlmProvider, type CustomAgent } from '../types/Agent'
import { CustomMcpServerTransportType, type McpServer } from '../types/Mcp'
import type { Tool } from '../types/Tool'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('detail enable switch', () => {
  it('saves the new value at once and confirms it', async () => {
    const onEnabledChange = vi.fn()
    const patch = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(useDetailEnableToggle, {
      enabled: true,
      onEnabledChange,
      patch,
    })

    await result.current.toggle(false)

    expect(patch).toHaveBeenCalledWith(false, false)
    expect(onEnabledChange.mock.calls).toEqual([[false], [false]])
    expect(toast.showSuccess).toHaveBeenCalledWith('detail_status_deactivated')
    expect(toast.showError).not.toHaveBeenCalled()
  })

  it('puts the switch back and shows the error when the change is rejected', async () => {
    const onEnabledChange = vi.fn()
    const patch = vi.fn().mockRejectedValue(new Error('Service unavailable'))
    const { result } = renderHook(useDetailEnableToggle, {
      enabled: false,
      onEnabledChange,
      patch,
    })

    await result.current.toggle(true)

    expect(onEnabledChange.mock.calls).toEqual([[true], [false]])
    expect(toast.showError).toHaveBeenCalledWith(
      expect.stringContaining('detail_status_change_failed')
    )
    expect(toast.showError).toHaveBeenCalledWith(
      expect.stringContaining('Service unavailable')
    )
    expect(toast.showSuccess).not.toHaveBeenCalled()
  })

  it('treats a forced-disable answer as a failure where force is not offered', async () => {
    const onEnabledChange = vi.fn()
    const patch = vi
      .fn()
      .mockRejectedValue(
        new ApiClientError('In use', 409, undefined, false, true)
      )
    const { result, rerender } = renderHook(useDetailEnableToggle, {
      enabled: true,
      onEnabledChange,
      patch,
    })

    await result.current.toggle(false)
    rerender()

    expect(onEnabledChange.mock.calls).toEqual([[false], [true]])
    expect(result.current.forceConfirmVisible).toBe(false)
    expect(toast.showError).toHaveBeenCalledTimes(1)
  })

  it('asks before a forced disable and sends it with force once confirmed', async () => {
    const onEnabledChange = vi.fn()
    const patch = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiClientError('In use', 409, undefined, false, true)
      )
      .mockResolvedValueOnce(undefined)
    const { result, rerender } = renderHook(useDetailEnableToggle, {
      enabled: true,
      onEnabledChange,
      patch,
      allowForce: true,
    })

    await result.current.toggle(false)
    rerender()

    expect(onEnabledChange.mock.calls).toEqual([[false], [true]])
    expect(result.current.forceConfirmVisible).toBe(true)
    expect(toast.showError).not.toHaveBeenCalled()

    await result.current.confirmForce()
    rerender()

    expect(patch).toHaveBeenLastCalledWith(false, true)
    expect(onEnabledChange).toHaveBeenLastCalledWith(false)
    expect(result.current.forceConfirmVisible).toBe(false)
    expect(toast.showSuccess).toHaveBeenCalledWith('detail_status_deactivated')
  })
})

describe('agent detail Save after the enable switch', () => {
  const agent = {
    id: 'order-helper',
    type: 'custom',
    name: { en: 'Order helper' },
    description: { en: 'Answers order questions' },
    userPrompt: 'Stored prompt',
    enabled: true,
    triggers: [{ type: 'endpoint' }],
    llmConfig: { model: 'gpt-4o', provider: LlmProvider.EMPORIX_OPENAI },
  } as unknown as CustomAgent
  const availableTools: Tool[] = []
  const onSave = vi.fn()

  it('keeps unsaved edits when the switch changes and saves the switch value', async () => {
    const { result, rerender } = renderHook(useAgentConfig, {
      agent,
      availableTools,
      onSave,
      enabledOverride: undefined as boolean | undefined,
    })
    result.current.updateField('prompt', 'Edited prompt')
    rerender()

    rerender({ agent, availableTools, onSave, enabledOverride: false })

    expect(result.current.state.prompt).toBe('Edited prompt')

    await result.current.handleSave()

    expect(upsertCustomAgent).toHaveBeenCalledWith(
      appState,
      expect.objectContaining({ enabled: false, userPrompt: 'Edited prompt' })
    )
  })

  it('saves the stored value when the switch was not touched', async () => {
    const { result } = renderHook(useAgentConfig, {
      agent,
      availableTools,
      onSave,
      enabledOverride: undefined,
    })

    await result.current.handleSave()

    expect(upsertCustomAgent).toHaveBeenCalledWith(
      appState,
      expect.objectContaining({ enabled: true })
    )
  })
})

describe('MCP server detail Save after the enable switch', () => {
  const mcpServer: McpServer = {
    id: 'erp',
    name: 'ERP',
    type: 'custom',
    transport: CustomMcpServerTransportType.STREAMABLE_HTTP,
    config: { url: 'https://erp.example.com/mcp' },
    enabled: false,
  }
  const onSave = vi.fn()

  it('keeps unsaved edits when the switch changes and saves the switch value', async () => {
    const { result, rerender } = renderHook(useMcpConfig, {
      mcpServer,
      isCreating: false,
      onSave,
      enabledOverride: undefined as boolean | undefined,
    })
    result.current.updateField('url', 'https://erp.example.com/mcp/v2')
    rerender()

    rerender({ mcpServer, isCreating: false, onSave, enabledOverride: true })

    expect(result.current.state.url).toBe('https://erp.example.com/mcp/v2')

    await result.current.handleSave()

    expect(upsertMcpServer).toHaveBeenCalledWith(
      appState,
      expect.objectContaining({
        enabled: true,
        config: expect.objectContaining({
          url: 'https://erp.example.com/mcp/v2',
        }),
      })
    )
  })
})
