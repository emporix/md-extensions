import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CustomAgent,
  LlmConfig,
  McpServer,
  NativeTool,
  LocalizedString,
  LlmProvider,
  BaseProvider,
  parseBaseProvider,
} from '../types/Agent'
import { upsertCustomAgent } from '../services/agentService'
import { useAppliedGeneration } from '../contexts/AppliedGenerationContext'
import { agentSaveMixins, appendAppliedProvenance } from '../utils/aiProvenance'
import { useAppState } from '../contexts/AppStateContext'
import { useToast } from '../contexts/ToastContext'
import { ApiClientError } from '../services/apiClient'
import { formatApiError } from '../utils/errorHelpers'
import { hasAnyLocalizedValue } from '../utils/agentHelpers'
import {
  AgentCommerceFilterDsl,
  commerceTriggerExtractEvents,
  commerceTriggerExtractEventScopes,
  commerceTriggerExtractFilter,
  mergeCommerceTriggerPersistedConfig,
  isCommerceFilterValid,
} from '../utils/agentFilterDslHelpers'
import {
  getValidCollaborations,
  areCollaborationsValid,
} from '../utils/agentCollaborationHelpers'
import { isFormDirty, toFormSnapshot } from '../utils/formDirty'
import { isValidAgentOutputJsonSchema } from '../utils/validateJsonSchema'
import {
  areTeamsAgentToolsValid,
  getSelectedTeamsToolIds,
  isAgentDefaultInboundOwnerForTeamsTools,
  teamsNativeToolHasAllowedOperations,
  TEAMS_TRIGGER,
} from '../utils/teamsRoutingHelpers'
import {
  areSlackAgentToolsValid,
  getSelectedSlackToolIds,
  slackNativeToolHasAllowedOperations,
} from '../utils/slackRoutingHelpers'
import {
  isSlackTriggerToolValidationValid,
  isTeamsTriggerToolValidationValid,
} from '../utils/agentTriggerValidationHelpers'
import { Tool } from '../types/Tool'
import {
  normalizeAdditionalParamsForSave,
  parseAdditionalParamsJson,
  stringifyAdditionalParams,
} from '../utils/llmAdditionalParamsHelpers'

interface UseAgentConfigProps {
  agent: CustomAgent | null
  availableTools: Tool[]
  onSave: (agent: CustomAgent) => void
  /** Enabled value set on the detail page since load; Save sends it. */
  enabledOverride?: boolean
}

interface AgentCollaboration {
  agentId: string
  description: string
}

interface AgentConfigState {
  agentId: string
  agentName: LocalizedString
  description: LocalizedString
  agentType: string
  triggerTypes: string[]
  prompt: string
  templatePrompt: string
  outputFormat: string
  model: string
  temperature: string
  disableTemperature: boolean
  maxTokens: string
  provider: LlmProvider
  tokenId: string
  recursionLimit: string
  enableMemory: boolean
  selectedIcon: string
  mcpServers: McpServer[]
  nativeTools: NativeTool[]
  agentCollaborations: AgentCollaboration[]
  tags: string[]
  requiredScopes: string[]
  baseProvider: BaseProvider | ''
  selfHostedUrl: string
  selfHostedUseOAuth: boolean
  selfHostedAuthHeaderName: string
  selfHostedTokenId: string
  oauthId: string
  fileProcessingUseResponsesApi: boolean
  fileProcessingExtraModelKey: string
  commerceEvents: string[]
  commerceEventFilter: AgentCommerceFilterDsl | null
  eventScopes: string[]
  additionalParamsJson: string
}

export const useAgentConfig = ({
  agent,
  availableTools,
  onSave,
  enabledOverride,
}: UseAgentConfigProps) => {
  const appState = useAppState()
  const { t } = useTranslation()
  const { showSuccess, showError } = useToast()
  const { readAppliedGenerations, clearAppliedGenerations } =
    useAppliedGeneration()
  const [showDisableConfirm, setShowDisableConfirm] = useState(false)
  const [disableConfirmMessage, setDisableConfirmMessage] = useState('')
  const [pendingAgent, setPendingAgent] = useState<CustomAgent | null>(null)

  const [state, setState] = useState<AgentConfigState>({
    agentId: '',
    agentName: {} as LocalizedString,
    description: {} as LocalizedString,
    agentType: 'custom',
    triggerTypes: ['endpoint'],
    prompt: '',
    templatePrompt: '',
    outputFormat: '',
    model: '',
    temperature: '0',
    disableTemperature: false,
    maxTokens: '0',
    provider: LlmProvider.EMPORIX_OPENAI,
    tokenId: '',
    recursionLimit: '20',
    enableMemory: true,
    selectedIcon: 'robot',
    mcpServers: [],
    nativeTools: [],
    agentCollaborations: [],
    tags: [],
    requiredScopes: [],
    baseProvider: '',
    selfHostedUrl: '',
    selfHostedUseOAuth: false,
    selfHostedAuthHeaderName: '',
    selfHostedTokenId: '',
    oauthId: '',
    fileProcessingUseResponsesApi: false,
    fileProcessingExtraModelKey: '',
    commerceEvents: [],
    commerceEventFilter: null,
    eventScopes: [],
    additionalParamsJson: '',
  })

  const [saving, setSaving] = useState(false)
  const [baseline, setBaseline] = useState<string | null>(null)

  useEffect(() => {
    if (agent) {
      const agentType = agent.type || 'custom'
      const triggerTypes = agent.triggers?.map((trigger) => trigger.type) || [
        'endpoint',
      ]

      const nextState: AgentConfigState = {
        agentId: agent.id,
        agentName: agent.name || ({} as LocalizedString),
        description: agent.description || ({} as LocalizedString),
        agentType: agentType,
        triggerTypes,
        prompt: agent.userPrompt || '',
        templatePrompt: agent.templatePrompt || '',
        outputFormat: agent.outputFormat || '',
        model: agent.llmConfig?.model || '',
        temperature: agent.llmConfig?.temperature?.toString() || '0',
        disableTemperature: agent.llmConfig?.temperature === undefined,
        maxTokens: agent.llmConfig?.maxTokens?.toString() || '0',
        provider: agent.llmConfig?.provider || LlmProvider.EMPORIX_OPENAI,
        additionalParamsJson: stringifyAdditionalParams(
          agent.llmConfig?.additionalParams ?? null
        ),
        tokenId: agent.llmConfig?.token?.id || '',
        recursionLimit: agent.maxRecursionLimit?.toString() || '20',
        enableMemory:
          agent.enableMemory !== undefined ? !!agent.enableMemory : true,
        selectedIcon: agent.icon || 'robot',
        mcpServers: agent.mcpServers || [],
        nativeTools: agent.nativeTools || [],
        agentCollaborations: agent.agentCollaborations || [],
        tags: agent.tags || [],
        requiredScopes: agent.requiredScopes || [],
        baseProvider: parseBaseProvider(agent.llmConfig?.baseProvider),
        selfHostedUrl: agent.llmConfig?.selfHostedParams?.url || '',
        ...(() => {
          const selfHostedParams = agent.llmConfig?.selfHostedParams
          const resolveRefId = (ref: { id: string } | string | undefined) =>
            typeof ref === 'object' ? ref?.id || '' : ref || ''

          const oauthId = resolveRefId(selfHostedParams?.oauth)

          if (oauthId) {
            return {
              selfHostedUseOAuth: true,
              selfHostedAuthHeaderName: '',
              selfHostedTokenId: '',
              oauthId,
            }
          }

          return {
            selfHostedUseOAuth: false,
            selfHostedAuthHeaderName:
              selfHostedParams?.authorizationHeaderName || '',
            selfHostedTokenId: resolveRefId(
              selfHostedParams?.authorizationHeaderToken
            ),
            oauthId: '',
          }
        })(),
        fileProcessingUseResponsesApi:
          !!agent.llmConfig?.selfHostedParams?.fileProcessingConfig
            ?.useResponsesApi,
        fileProcessingExtraModelKey:
          agent.llmConfig?.selfHostedParams?.fileProcessingConfig
            ?.extraModelKey || '',
        ...(() => {
          const raw = agent.triggers?.find(
            (trigger) => trigger.type === 'commerce_events'
          )?.config as Record<string, unknown> | null | undefined
          return {
            commerceEvents: commerceTriggerExtractEvents(raw ?? null),
            commerceEventFilter: commerceTriggerExtractFilter(raw ?? null),
            eventScopes: commerceTriggerExtractEventScopes(raw ?? null),
          }
        })(),
      }
      setState(nextState)
      setBaseline(toFormSnapshot(nextState))
    }
  }, [agent])

  const updateField = useCallback((field: string, value: unknown) => {
    setState((prev) => ({ ...prev, [field]: value }))
  }, [])

  const buildAgentFromState = useCallback(
    (changeNote?: string) => {
      if (!agent) return null

      const parsedAdditionalParams = parseAdditionalParamsJson(
        state.additionalParamsJson
      )
      if (!parsedAdditionalParams.ok) {
        return null
      }

      const isUpdate = !!agent.id
      const baseMetadata = agent.metadata ?? {
        version: 0,
        createdAt: new Date().toISOString(),
        modifiedAt: new Date().toISOString(),
        schema: null,
        mixins: {},
      }
      const trimmedChangeNote = changeNote?.trim()
      const metadata = isUpdate
        ? {
            version: baseMetadata.version,
            createdAt: baseMetadata.createdAt,
            modifiedAt: baseMetadata.modifiedAt,
            schema: baseMetadata.schema,
            mixins: baseMetadata.mixins ?? {},
            ...(trimmedChangeNote ? { changeNote: trimmedChangeNote } : {}),
          }
        : baseMetadata

      const triggers = state.triggerTypes.map((triggerType) => ({
        type: triggerType,
        config:
          triggerType === 'commerce_events'
            ? mergeCommerceTriggerPersistedConfig(
                state.commerceEvents,
                state.commerceEventFilter,
                state.eventScopes
              )
            : null,
      }))

      const existingTeamsTrigger = agent.triggers?.find(
        (trigger) => trigger.type === TEAMS_TRIGGER
      )
      const isDefaultInboundAgent = isAgentDefaultInboundOwnerForTeamsTools(
        state.agentId,
        state.nativeTools,
        availableTools
      )
      if (
        existingTeamsTrigger &&
        isDefaultInboundAgent &&
        !state.triggerTypes.includes(TEAMS_TRIGGER)
      ) {
        triggers.push(existingTeamsTrigger)
      }

      return {
        ...agent,
        id: state.agentId || '',
        name: state.agentName || ({} as LocalizedString),
        description: state.description || ({} as LocalizedString),
        triggers: triggers,
        userPrompt: state.prompt || '',
        templatePrompt: state.templatePrompt || undefined,
        outputFormat: state.outputFormat.trim() || undefined,
        llmConfig: (() => {
          const additionalParams = parsedAdditionalParams.value
            ? normalizeAdditionalParamsForSave(parsedAdditionalParams.value)
            : null

          const baseConfig: LlmConfig = {
            model: state.model || '',
            maxTokens: parseInt(state.maxTokens, 10) || 0,
            provider: state.provider,
            additionalParams,
          }

          if (!state.disableTemperature) {
            baseConfig.temperature = parseFloat(state.temperature) || 0
          }

          if (
            state.provider !== LlmProvider.EMPORIX_OPENAI &&
            state.provider !== LlmProvider.SELF_HOSTED_OLLAMA &&
            state.provider !== LlmProvider.SELF_HOSTED_VLLM &&
            state.tokenId
          ) {
            baseConfig.token = { id: state.tokenId }
          }

          if (
            state.provider === LlmProvider.SELF_HOSTED_OLLAMA ||
            state.provider === LlmProvider.SELF_HOSTED_VLLM
          ) {
            if (state.baseProvider) {
              baseConfig.baseProvider = state.baseProvider
            }

            baseConfig.selfHostedParams = {
              url: state.selfHostedUrl || '',
            }

            if (state.selfHostedUseOAuth) {
              if (state.oauthId) {
                baseConfig.selfHostedParams.oauth = { id: state.oauthId }
              }
            } else {
              if (state.selfHostedAuthHeaderName) {
                baseConfig.selfHostedParams.authorizationHeaderName =
                  state.selfHostedAuthHeaderName
              }

              if (state.selfHostedTokenId) {
                baseConfig.selfHostedParams.authorizationHeaderToken = {
                  id: state.selfHostedTokenId,
                }
              }
            }

            const extraModelKey = state.fileProcessingExtraModelKey.trim()
            if (state.fileProcessingUseResponsesApi || extraModelKey) {
              baseConfig.selfHostedParams.fileProcessingConfig = {
                useResponsesApi: state.fileProcessingUseResponsesApi,
                ...(extraModelKey ? { extraModelKey } : {}),
              }
            }
          }

          return baseConfig
        })(),
        maxRecursionLimit: parseInt(state.recursionLimit, 10) || 20,
        enableMemory: state.enableMemory,
        mcpServers: state.mcpServers || [],
        nativeTools: state.nativeTools || [],
        agentCollaborations: getValidCollaborations(state.agentCollaborations),
        enabled: enabledOverride ?? (agent.enabled || false),
        type: agent.type,
        metadata,
        icon: state.selectedIcon,
        tags: state.tags || [],
        requiredScopes: state.requiredScopes || [],
        ...agentSaveMixins(agent.mixins),
      } as CustomAgent
    },
    [agent, state, availableTools, enabledOverride]
  )

  const handleSave = useCallback(
    async (changeNote?: string) => {
      if (!agent) return

      setSaving(true)

      const updatedAgent = buildAgentFromState(changeNote)
      if (!updatedAgent) {
        setSaving(false)
        return
      }
      let persistedAgent: CustomAgent | undefined

      try {
        persistedAgent = appendAppliedProvenance(
          updatedAgent,
          readAppliedGenerations(),
          agent.id ? 'update' : 'create'
        )
        await upsertCustomAgent(appState, persistedAgent)

        setSaving(false)
        clearAppliedGenerations()
        const isUpdate = !!agent.id
        showSuccess(
          isUpdate
            ? t('agent_updated_successfully')
            : t('agent_created_successfully')
        )
        setBaseline(toFormSnapshot(state))
        onSave(persistedAgent)

        setPendingAgent(null)
        setShowDisableConfirm(false)
      } catch (error) {
        setSaving(false)

        if (
          persistedAgent &&
          error instanceof ApiClientError &&
          error.disableable
        ) {
          setPendingAgent(persistedAgent)
          setDisableConfirmMessage(error.message)
          setShowDisableConfirm(true)
          return
        }

        if (error instanceof ApiClientError && error.status === 409) {
          showError(t('agent_id_already_exists'))
          return
        }

        const errorMessage = formatApiError(error, t('failed_to_save_agent'))
        showError(t('error_saving_agent', { message: errorMessage }))
      }
    },
    [
      agent,
      appState,
      buildAgentFromState,
      clearAppliedGenerations,
      onSave,
      readAppliedGenerations,
      showSuccess,
      showError,
      state,
      t,
    ]
  )

  const handleConfirmDisable = useCallback(async () => {
    if (!pendingAgent) return

    setSaving(true)
    setShowDisableConfirm(false)

    try {
      const disabledAgent: CustomAgent = {
        ...pendingAgent,
        enabled: false,
      }

      await upsertCustomAgent(appState, disabledAgent)

      setSaving(false)
      clearAppliedGenerations()
      const isUpdate = !!pendingAgent.id
      showSuccess(
        isUpdate
          ? t('agent_updated_deactivated_successfully')
          : t('agent_created_deactivated_successfully')
      )
      setBaseline(toFormSnapshot(state))
      onSave(disabledAgent)

      setPendingAgent(null)
    } catch (error) {
      setSaving(false)
      const errorMessage = formatApiError(error, t('failed_to_save_agent'))
      showError(t('error_saving_agent', { message: errorMessage }))
      setPendingAgent(null)
    }
  }, [
    pendingAgent,
    appState,
    clearAppliedGenerations,
    onSave,
    showSuccess,
    showError,
    state,
    t,
  ])

  const handleCancelDisable = useCallback(() => {
    setShowDisableConfirm(false)
    setPendingAgent(null)
    setSaving(false)
  }, [])

  const isFormValid = useCallback(() => {
    const isCreating = !agent?.id
    const isEmporixProvider = state.provider === LlmProvider.EMPORIX_OPENAI
    const isSelfHosted =
      state.provider === LlmProvider.SELF_HOSTED_OLLAMA ||
      state.provider === LlmProvider.SELF_HOSTED_VLLM

    const basicValidation =
      hasAnyLocalizedValue(state.agentName) &&
      hasAnyLocalizedValue(state.description) &&
      state.prompt.trim() &&
      state.model.trim() &&
      (isCreating ? state.agentId.trim() : true)

    const tokenValidation =
      isEmporixProvider || isSelfHosted || !isCreating || state.tokenId.trim()

    const selfHostedValidation =
      !isSelfHosted ||
      (state.selfHostedUrl.trim() &&
        (!state.selfHostedUseOAuth || !!state.oauthId.trim()))

    const triggerValidation = state.triggerTypes.length > 0

    const commerceFilterValidation =
      !state.triggerTypes.includes('commerce_events') ||
      (state.commerceEvents.length > 0 &&
        (!state.commerceEventFilter ||
          isCommerceFilterValid(state.commerceEventFilter)))

    const collaborationValidation = areCollaborationsValid(
      state.agentCollaborations
    )

    const outputFormatValidation = isValidAgentOutputJsonSchema(
      state.outputFormat
    )

    const additionalParamsValidation = parseAdditionalParamsJson(
      state.additionalParamsJson
    ).ok

    const selectedSlackToolCount = getSelectedSlackToolIds(
      state.nativeTools,
      availableTools
    ).length
    const selectedTeamsToolCount = getSelectedTeamsToolIds(
      state.nativeTools,
      availableTools
    ).length

    const slackTriggerToolValidation = isSlackTriggerToolValidationValid(
      state.triggerTypes,
      selectedSlackToolCount
    )

    const teamsTriggerToolValidation = isTeamsTriggerToolValidationValid(
      state.triggerTypes,
      selectedTeamsToolCount
    )

    const teamsToolValidation =
      areTeamsAgentToolsValid(state.nativeTools, availableTools) &&
      getSelectedTeamsToolIds(state.nativeTools, availableTools).every(
        (toolId) => {
          const nativeTool = state.nativeTools.find(
            (tool) => tool.id === toolId
          )
          const tool = availableTools.find((entry) => entry.id === toolId)
          return teamsNativeToolHasAllowedOperations(nativeTool, tool)
        }
      )

    const slackToolValidation =
      areSlackAgentToolsValid(state.nativeTools, availableTools) &&
      getSelectedSlackToolIds(state.nativeTools, availableTools).every(
        (toolId) => {
          const nativeTool = state.nativeTools.find(
            (tool) => tool.id === toolId
          )
          const tool = availableTools.find((entry) => entry.id === toolId)
          return slackNativeToolHasAllowedOperations(nativeTool, tool)
        }
      )

    return (
      basicValidation &&
      tokenValidation &&
      selfHostedValidation &&
      triggerValidation &&
      commerceFilterValidation &&
      collaborationValidation &&
      outputFormatValidation &&
      additionalParamsValidation &&
      slackTriggerToolValidation &&
      teamsTriggerToolValidation &&
      teamsToolValidation &&
      slackToolValidation
    )
  }, [state, agent?.id, availableTools])

  return {
    state,
    saving,
    updateField,
    handleSave,
    isFormValid: isFormValid(),
    isDirty: isFormDirty(state, baseline),
    showDisableConfirm,
    disableConfirmMessage,
    handleConfirmDisable,
    handleCancelDisable,
  }
}
