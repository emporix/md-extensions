import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CustomMcpServerTransportType, McpServer, McpTool } from '../types/Mcp'
import { useAppState } from '../contexts/AppStateContext'
import { useToast } from '../contexts/ToastContext'
import { upsertMcpServer as upsertMcpServerApi } from '../services/mcpService'
import { useAppliedGeneration } from '../contexts/AppliedGenerationContext'
import { appendAppliedProvenance } from '../utils/aiProvenance'
import { formatApiError } from '../utils/errorHelpers'
import { isFormDirty, toFormSnapshot } from '../utils/formDirty'
import { createEmptyMcpTool, MCP_TOOL_NAME_PATTERN } from '../utils/mcpHelpers'
import {
  readToolProvenanceKey,
  rebaseStoredToolProvenance,
  stampToolProvenance,
  withToolProvenanceKey,
} from '../utils/mcpToolProvenance'
import { isValidAgentOutputJsonSchema } from '../utils/validateJsonSchema'
import { sanitizeIdInput } from '../utils/validation'
import { validateMcpServer } from '../utils/mcpValidationHelpers'

interface UseDynamicMcpConfigProps {
  mcpServer: McpServer | null
  isCreating: boolean
  onSave: (savedId: string, savedServer?: McpServer) => void
  /** Enabled value set on the detail page since load; Save sends it. */
  enabledOverride?: boolean
}

type FormMcpTool = McpTool & { provenanceKey: string }

interface DynamicMcpConfigState {
  mcpServerId: string
  mcpServerName: string
  tools: FormMcpTool[]
}

const formTool = (tool: McpTool): FormMcpTool => withToolProvenanceKey(tool)

const formTools = (tools: readonly McpTool[]): FormMcpTool[] =>
  tools.map((tool) => formTool(tool))

export type DynamicMcpConfigField = 'mcpServerId' | 'mcpServerName'

export const useDynamicMcpConfig = ({
  mcpServer,
  isCreating,
  onSave,
  enabledOverride,
}: UseDynamicMcpConfigProps) => {
  const appState = useAppState()
  const { t } = useTranslation()
  const { showSuccess, showError } = useToast()
  const {
    readAppliedGenerations,
    readAppliedToolProvenanceKeys,
    clearAppliedGenerations,
  } = useAppliedGeneration()
  const initialTools = [formTool(createEmptyMcpTool())]
  const loadedToolKeysRef = useRef(
    initialTools.map((tool) => tool.provenanceKey)
  )
  const [state, setState] = useState<DynamicMcpConfigState>({
    mcpServerId: '',
    mcpServerName: '',
    tools: initialTools,
  })
  const [saving, setSaving] = useState(false)
  const [baseline, setBaseline] = useState<string | null>(null)

  useEffect(() => {
    if (mcpServer?.type === 'dynamic') {
      const nextState: DynamicMcpConfigState = {
        mcpServerId: mcpServer.id ?? '',
        mcpServerName: mcpServer.name ?? '',
        tools: formTools(
          mcpServer.tools && mcpServer.tools.length > 0
            ? mcpServer.tools.map((tool) => ({
                ...tool,
                enabled: tool.enabled !== false,
                config: {
                  requiredScopes: tool.config?.requiredScopes ?? [],
                  inputSchema: tool.config?.inputSchema ?? '{"type":"object"}',
                  invocation: {
                    functionId: tool.config?.invocation?.functionId ?? '',
                    method: tool.config?.invocation?.method ?? 'POST',
                    argsLocation:
                      tool.config?.invocation?.argsLocation ?? 'body',
                  },
                },
              }))
            : [createEmptyMcpTool()]
        ),
      }
      loadedToolKeysRef.current = nextState.tools.map(
        (tool) => tool.provenanceKey
      )
      setState(nextState)
      setBaseline(toFormSnapshot(nextState))
    }
  }, [mcpServer])

  const updateField = useCallback(
    (field: DynamicMcpConfigField, value: string) => {
      setState((prev) => ({
        ...prev,
        [field]: field === 'mcpServerId' ? sanitizeIdInput(value) : value,
      }))
    },
    []
  )

  const updateTool = useCallback((index: number, tool: McpTool) => {
    setState((prev) => ({
      ...prev,
      tools: prev.tools.map((existing, idx) => {
        if (idx !== index) {
          return existing
        }
        const provenanceKey =
          readToolProvenanceKey(tool) ?? existing.provenanceKey
        return { ...tool, provenanceKey }
      }),
    }))
  }, [])

  const addTool = useCallback(() => {
    setState((prev) => ({
      ...prev,
      tools: [...prev.tools, formTool(createEmptyMcpTool())],
    }))
  }, [])

  const removeTool = useCallback((index: number) => {
    setState((prev) => ({
      ...prev,
      tools: prev.tools.filter((_, idx) => idx !== index),
    }))
  }, [])

  const isToolValid = useCallback((tool: McpTool) => {
    if (tool.enabled === false) {
      return true
    }

    const name = tool.name.trim()
    const inputSchema = tool.config?.inputSchema?.trim() ?? ''

    return (
      !!name &&
      MCP_TOOL_NAME_PATTERN.test(name) &&
      !!tool.prompt?.trim() &&
      !!inputSchema &&
      isValidAgentOutputJsonSchema(inputSchema) &&
      !!tool.config?.invocation?.functionId?.trim() &&
      !!tool.config?.invocation?.method
    )
  }, [])

  const isFormValid = useCallback(() => {
    if (!state.mcpServerName.trim()) {
      return false
    }

    if (isCreating && !state.mcpServerId.trim()) {
      return false
    }

    if (state.tools.length === 0) {
      return false
    }

    const mcpEnabled = enabledOverride ?? mcpServer?.enabled ?? true
    if (mcpEnabled && !state.tools.some((tool) => tool.enabled !== false)) {
      return false
    }

    return state.tools.every(isToolValid)
  }, [
    enabledOverride,
    isCreating,
    isToolValid,
    mcpServer?.enabled,
    state.mcpServerId,
    state.mcpServerName,
    state.tools,
  ])

  const handleSave = useCallback(async () => {
    if (!mcpServer || !isFormValid()) {
      return
    }

    try {
      const currentKeys = state.tools.map((tool) => tool.provenanceKey)
      const generations = readAppliedGenerations()
      const generationKeys = readAppliedToolProvenanceKeys()
      const updatedMcpServer: McpServer = appendAppliedProvenance(
        {
          ...mcpServer,
          type: 'dynamic',
          id: state.mcpServerId,
          name: state.mcpServerName,
          transport: CustomMcpServerTransportType.STREAMABLE_HTTP,
          enabled: enabledOverride ?? mcpServer.enabled ?? true,
          tools: state.tools,
          config: undefined,
          mixins: rebaseStoredToolProvenance(
            mcpServer.mixins,
            loadedToolKeysRef.current,
            currentKeys
          ),
        },
        generations.map((envelope, index) =>
          stampToolProvenance(envelope, generationKeys[index], currentKeys)
        ),
        isCreating ? 'create' : 'update'
      )
      validateMcpServer(updatedMcpServer, t)
      setSaving(true)
      const saved = await upsertMcpServerApi(appState, updatedMcpServer)
      const persisted: McpServer = {
        ...updatedMcpServer,
        ...saved,
        id: saved.id ?? state.mcpServerId,
        mixins: saved.mixins ?? updatedMcpServer.mixins,
        metadata: saved.metadata ?? updatedMcpServer.metadata,
      }
      clearAppliedGenerations()
      showSuccess(
        isCreating
          ? t('mcp_server_created_successfully')
          : t('mcp_server_updated_successfully')
      )
      setBaseline(toFormSnapshot(state))
      onSave(persisted.id ?? state.mcpServerId, persisted)
    } catch (err) {
      const errorMessage = formatApiError(err, t('error_saving_mcp_server'))
      showError(`${t('error_saving_mcp_server')}: ${errorMessage}`)
    } finally {
      setSaving(false)
    }
  }, [
    appState,
    clearAppliedGenerations,
    enabledOverride,
    isCreating,
    isFormValid,
    mcpServer,
    onSave,
    readAppliedGenerations,
    readAppliedToolProvenanceKeys,
    showError,
    showSuccess,
    state,
    t,
  ])

  return {
    state,
    saving,
    updateField,
    updateTool,
    addTool,
    removeTool,
    handleSave,
    isFormValid: isFormValid(),
    isDirty: isFormDirty(state, baseline),
  }
}
