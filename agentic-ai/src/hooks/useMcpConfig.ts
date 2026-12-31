import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { CustomMcpServerTransportType, McpServer } from '../types/Mcp'
import { useAppState } from '../contexts/AppStateContext'
import { useToast } from '../contexts/ToastContext'
import { upsertMcpServer as upsertMcpServerApi } from '../services/mcpService'
import { formatApiError } from '../utils/errorHelpers'
import { isFormDirty, toFormSnapshot } from '../utils/formDirty'
import { isDynamicMcpServer } from '../utils/mcpHelpers'
import { sanitizeIdInput } from '../utils/validation'
import { validateMcpServer } from '../utils/mcpValidationHelpers'

interface UseMcpConfigProps {
  mcpServer: McpServer | null
  isCreating: boolean
  onSave: (savedId: string) => void
  /** Enabled value set on the detail page since load; Save sends it. */
  enabledOverride?: boolean
}

interface McpConfigState {
  mcpServerId: string
  mcpServerName: string
  url: string
  transport: CustomMcpServerTransportType
  authorizationHeaderName: string
  authorizationHeaderToken: string
}

export type McpConfigField = keyof McpConfigState

export const useMcpConfig = ({
  mcpServer,
  isCreating,
  onSave,
  enabledOverride,
}: UseMcpConfigProps) => {
  const appState = useAppState()
  const { t } = useTranslation()
  const { showSuccess, showError } = useToast()
  const [state, setState] = useState<McpConfigState>({
    mcpServerId: '',
    mcpServerName: '',
    url: '',
    transport: CustomMcpServerTransportType.STREAMABLE_HTTP,
    authorizationHeaderName: '',
    authorizationHeaderToken: '',
  })
  const [saving, setSaving] = useState(false)
  const [baseline, setBaseline] = useState<string | null>(null)

  useEffect(() => {
    if (mcpServer && !isDynamicMcpServer(mcpServer)) {
      const nextState: McpConfigState = {
        mcpServerId: mcpServer.id ?? '',
        mcpServerName: mcpServer.name ?? '',
        url: mcpServer.config?.url ?? '',
        transport:
          mcpServer.transport ?? CustomMcpServerTransportType.STREAMABLE_HTTP,
        authorizationHeaderName:
          mcpServer.config?.authorizationHeaderName ?? '',
        authorizationHeaderToken:
          mcpServer.config?.authorizationHeaderToken?.id ?? '',
      }
      setState(nextState)
      setBaseline(toFormSnapshot(nextState))
    }
  }, [mcpServer])

  const updateField = useCallback(
    (field: McpConfigField, value: string | CustomMcpServerTransportType) => {
      setState((prev) => ({
        ...prev,
        [field]:
          field === 'mcpServerId' && typeof value === 'string'
            ? sanitizeIdInput(value)
            : value,
      }))
    },
    []
  )

  const isFormValid = useCallback(() => {
    if (!state.mcpServerName.trim() || !state.url.trim()) {
      return false
    }

    if (isCreating && !state.mcpServerId.trim()) {
      return false
    }

    return true
  }, [isCreating, state.mcpServerId, state.mcpServerName, state.url])

  const handleSave = useCallback(async () => {
    if (!mcpServer || !isFormValid() || isDynamicMcpServer(mcpServer)) {
      return
    }

    const updatedMcpServer: McpServer = {
      ...mcpServer,
      type: 'custom',
      id: state.mcpServerId,
      name: state.mcpServerName,
      transport: state.transport,
      enabled: enabledOverride ?? mcpServer.enabled ?? true,
      config: {
        url: state.url,
        authorizationHeaderName: state.authorizationHeaderName.trim()
          ? state.authorizationHeaderName
          : undefined,
        authorizationHeaderToken: state.authorizationHeaderToken
          ? { id: state.authorizationHeaderToken }
          : undefined,
      },
    }

    try {
      validateMcpServer(updatedMcpServer, t)
      setSaving(true)
      await upsertMcpServerApi(appState, updatedMcpServer)
      showSuccess(
        isCreating
          ? t('mcp_server_created_successfully')
          : t('mcp_server_updated_successfully')
      )
      setBaseline(toFormSnapshot(state))
      onSave(state.mcpServerId)
    } catch (err) {
      const errorMessage = formatApiError(err, t('error_saving_mcp_server'))
      showError(`${t('error_saving_mcp_server')}: ${errorMessage}`)
    } finally {
      setSaving(false)
    }
  }, [
    appState,
    enabledOverride,
    isCreating,
    isFormValid,
    mcpServer,
    onSave,
    showError,
    showSuccess,
    state,
    t,
  ])

  return {
    state,
    saving,
    updateField,
    handleSave,
    isFormValid: isFormValid(),
    isDirty: isFormDirty(state, baseline),
  }
}
