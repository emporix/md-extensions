import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  RagEmporixEmbeddingConfig,
  RagEmporixFieldConfig,
  RagEmporixFilterFieldConfig,
  Tool,
  ToolConfig,
} from '../types/Tool'
import { CustomSchemaType } from '../types/Schema'
import { useAppState } from '../contexts/AppStateContext'
import { useToast } from '../contexts/ToastContext'
import {
  getTokens,
  getTools,
  updateTool as updateToolApi,
} from '../services/toolsService'
import { getCustomAgents } from '../services/agentService'
import { CustomAgent } from '../types/Agent'
import {
  getRagFilterMetadata,
  getRagMetadata,
  RagFilterMetadataField,
} from '../services/aiRagIndexerService'
import {
  buildRagEmporixEntityTypeOptions,
  getCustomSchemaTypes,
} from '../services/schemaService'
import { formatApiError } from '../utils/errorHelpers'
import {
  isFormDirty,
  nextBaselineAfterSilentUpdate,
  toFormSnapshot,
} from '../utils/formDirty'
import { sanitizeIdInput } from '../utils/validation'
import {
  createEmptyFilterField,
  resolveRagEntityType,
  toRagEmporixToolConfig,
} from '../utils/ragEmporixToolHelpers'
import {
  MIXINS_PREFIX,
  applyRagCustomDefaults,
  applyRagEmporixDefaults,
  applySearchToolDefaults,
  isToolFormValid as isToolFormValidBase,
  mergeRagEmporixConfigOnLoad,
  toFileToolConfig,
  toSearchToolConfig,
} from '../utils/toolConfigHelpers'
import {
  applyTeamsToolDefaults,
  countTeamsToolsForTeam,
  toTeamsToolConfigForSave,
} from '../utils/teamsRoutingHelpers'
import {
  applySlackToolDefaults,
  countSlackToolsForTeam,
  toSlackToolConfigForSave,
} from '../utils/slackRoutingHelpers'
import {
  clearTeamsToolInstallDraft,
  readTeamsToolInstallDraft,
  TeamsGraphConsentCallback,
  TeamsToolInstallDraft,
} from '../utils/teamsInstallCallback'

interface UseToolConfigProps {
  tool: Tool | null
  isCreating: boolean
  onSave: (savedToolId?: string, toolType?: string) => void
  onAgentsUpdated?: (agents: CustomAgent[]) => void
  /** Enabled value set on the detail page since load; Save sends it. */
  enabledOverride?: boolean
}

interface ToolConfigState {
  toolId: string
  toolName: string
  toolType: string
  config: ToolConfig
}

export type ToolConfigField = 'toolId' | 'toolName' | 'toolType'

export const useToolConfig = ({
  tool,
  isCreating,
  onSave,
  onAgentsUpdated,
  enabledOverride,
}: UseToolConfigProps) => {
  const appState = useAppState()
  const { t } = useTranslation()
  const { showSuccess, showError } = useToast()
  const [state, setState] = useState<ToolConfigState>({
    toolId: '',
    toolName: '',
    toolType: '',
    config: {},
  })
  const [saving, setSaving] = useState(false)
  const [baseline, setBaseline] = useState<string | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state
  const [availableTokens, setAvailableTokens] = useState<
    Array<{ id: string; name: string }>
  >([])
  const [availableFields, setAvailableFields] = useState<string[]>([])
  const [availableFilterFields, setAvailableFilterFields] = useState<
    RagFilterMetadataField[]
  >([])
  const [customSchemaTypes, setCustomSchemaTypes] = useState<
    CustomSchemaType[]
  >([])
  const [customSchemaTypesLoading, setCustomSchemaTypesLoading] =
    useState(false)
  const [allTools, setAllTools] = useState<Tool[]>([])
  const [allToolsLoaded, setAllToolsLoaded] = useState(false)

  useEffect(() => {
    if (!tool) {
      return
    }

    const loadedConfig = mergeRagEmporixConfigOnLoad(tool)
    const prev = stateRef.current
    const keepTeamsInstallDraft =
      isCreating &&
      !(tool.id ?? '').trim() &&
      prev.toolType === 'teams' &&
      !!prev.config.tenantId?.trim() &&
      (tool.type === 'slack' || !tool.type) &&
      !(tool.config?.tenantId ?? '').trim()

    if (keepTeamsInstallDraft) {
      return
    }

    const nextState: ToolConfigState = {
      toolId: tool.id ?? '',
      toolName: tool.name ?? '',
      toolType: tool.type ?? '',
      config:
        tool.type === 'teams'
          ? applyTeamsToolDefaults(loadedConfig)
          : tool.type === 'slack'
            ? applySlackToolDefaults(loadedConfig)
            : tool.type === 'search'
              ? applySearchToolDefaults(loadedConfig)
              : loadedConfig,
    }

    setState(nextState)
    setBaseline(toFormSnapshot(nextState))
  }, [isCreating, tool])

  useEffect(() => {
    if (
      (state.toolType !== 'teams' && state.toolType !== 'slack') ||
      !appState
    ) {
      setAllToolsLoaded(false)
      return
    }

    let cancelled = false
    setAllToolsLoaded(false)
    ;(async () => {
      try {
        const tools = await getTools(appState)
        if (!cancelled) {
          setAllTools(tools)
          setAllToolsLoaded(true)
        }
      } catch {
        if (!cancelled) {
          setAllTools([])
          setAllToolsLoaded(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [appState, state.toolType])

  const loadAvailableTokens = useCallback(async () => {
    try {
      const tokens = await getTokens(appState)
      setAvailableTokens(tokens)
    } catch (error) {
      console.error('Failed to load tokens:', error)
      showError(t('error_loading_tokens'))
    }
  }, [appState, showError, t])

  const loadRagMetadata = useCallback(async () => {
    const entityType = resolveRagEntityType(state.config.entityType)

    try {
      const [fieldsResult, filterFieldsResult] = await Promise.allSettled([
        getRagMetadata(appState, entityType),
        getRagFilterMetadata(appState, entityType),
      ])

      if (fieldsResult.status === 'fulfilled') {
        setAvailableFields(fieldsResult.value)
      } else {
        console.error('Failed to load fields:', fieldsResult.reason)
        showError(t('error_loading_fields'))
      }

      if (filterFieldsResult.status === 'fulfilled') {
        setAvailableFilterFields(filterFieldsResult.value)
      } else {
        console.error(
          'Failed to load filter fields:',
          filterFieldsResult.reason
        )
        showError(t('error_loading_filter_fields'))
      }
    } catch (error) {
      console.error('Failed to load RAG metadata:', error)
    }
  }, [appState, showError, state.config.entityType, t])

  const loadCustomSchemaTypes = useCallback(async () => {
    if (!appState?.tenant || !appState?.token) {
      return
    }

    setCustomSchemaTypesLoading(true)
    try {
      const types = await getCustomSchemaTypes(appState)
      setCustomSchemaTypes(types)
    } catch (error) {
      console.error('Failed to load custom schema types:', error)
      setCustomSchemaTypes([])
      showError(t('error_loading_entity_types'))
    } finally {
      setCustomSchemaTypesLoading(false)
    }
  }, [appState, showError, t])

  const ragEmporixEntityTypeOptions = useMemo(() => {
    const options = buildRagEmporixEntityTypeOptions(
      customSchemaTypes,
      t('product'),
      t('order'),
      t('customer'),
      t('legal_entity'),
      appState.contentLanguage
    )
    const currentValue = resolveRagEntityType(state.config.entityType)

    if (!options.some((option) => option.value === currentValue)) {
      return [...options, { label: currentValue, value: currentValue }]
    }

    return options
  }, [appState.contentLanguage, customSchemaTypes, state.config.entityType, t])

  useEffect(() => {
    if (
      (state.toolType === 'rag_custom' || state.toolType === 'rag_emporix') &&
      appState
    ) {
      loadAvailableTokens()
    }
  }, [state.toolType, appState, loadAvailableTokens])

  useEffect(() => {
    if (state.toolType === 'rag_emporix' && appState) {
      void loadCustomSchemaTypes()
    } else {
      setCustomSchemaTypes([])
    }
  }, [state.toolType, appState, loadCustomSchemaTypes])

  useEffect(() => {
    if (state.toolType === 'rag_emporix' && appState) {
      void loadRagMetadata()
    }
  }, [state.toolType, appState, loadRagMetadata])

  useEffect(() => {
    if (state.toolType === 'rag_emporix') {
      setState((prev) => {
        const nextConfig = applyRagEmporixDefaults(prev.config)
        if (nextConfig === prev.config) {
          return prev
        }
        const next = { ...prev, config: nextConfig }
        setBaseline((current) =>
          nextBaselineAfterSilentUpdate(current, prev, next)
        )
        return next
      })
    }
  }, [state.toolType, state.config.entityType, state.config.embeddingConfig])

  useEffect(() => {
    if (state.toolType === 'rag_custom') {
      setState((prev) => {
        const nextConfig = applyRagCustomDefaults(prev.config)
        if (nextConfig === prev.config) {
          return prev
        }
        const next = { ...prev, config: nextConfig }
        setBaseline((current) =>
          nextBaselineAfterSilentUpdate(current, prev, next)
        )
        return next
      })
    }
  }, [state.toolType, state.config.databaseConfig])

  const updateField = useCallback((field: ToolConfigField, value: string) => {
    setState((prev) => {
      if (field === 'toolType') {
        const nextConfig =
          value === 'teams'
            ? applyTeamsToolDefaults({})
            : value === 'slack'
              ? applySlackToolDefaults({})
              : value === 'search'
                ? applySearchToolDefaults({})
                : ({} as ToolConfig)
        return {
          ...prev,
          toolType: value,
          config: nextConfig,
        }
      }

      return {
        ...prev,
        [field]: field === 'toolId' ? sanitizeIdInput(value) : value,
      }
    })
  }, [])

  const updateConfig = useCallback((key: string, value: string | boolean) => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        [key]: value,
      },
    }))
  }, [])

  const updateAllowedOperations = useCallback((allowedOperations: string[]) => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        allowedOperations,
      },
    }))
  }, [])

  const updateRagEmporixEntityType = useCallback((entityType: string) => {
    setState((prev) => {
      const currentEntityType = resolveRagEntityType(prev.config.entityType)
      const nextEntityType = resolveRagEntityType(entityType)

      if (currentEntityType === nextEntityType) {
        return prev
      }

      return {
        ...prev,
        config: {
          ...prev.config,
          entityType: nextEntityType,
          indexedFields: [],
          filterFields: [],
        },
      }
    })
  }, [])

  const updateNestedConfig = useCallback(
    (parentKey: string, childKey: string, value: string) => {
      setState((prev) => ({
        ...prev,
        config: {
          ...prev.config,
          [parentKey]: {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ...((prev.config as any)[parentKey] || {}),
            [childKey]: value,
          },
        },
      }))
    },
    []
  )

  const updateDeeplyNestedConfig = useCallback(
    (
      parentKey: string,
      childKey: string,
      grandchildKey: string,
      value: string
    ) => {
      setState((prev) => ({
        ...prev,
        config: {
          ...prev.config,
          [parentKey]: {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ...((prev.config as any)[parentKey] || {}),
            [childKey]: {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              ...((prev.config as any)[parentKey]?.[childKey] || {}),
              [grandchildKey]: value,
            },
          },
        },
      }))
    },
    []
  )

  const updateEmbeddingDimensions = useCallback((value: number | null) => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        embeddingConfig: {
          ...(prev.config.embeddingConfig as RagEmporixEmbeddingConfig),
          dimensions: value,
        },
      },
    }))
  }, [])

  const addIndexedField = useCallback(() => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        indexedFields: [
          ...(prev.config.indexedFields || []),
          { name: '', key: '' },
        ],
      },
    }))
  }, [])

  const addCustomIndexedField = useCallback(() => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        indexedFields: [
          ...(prev.config.indexedFields || []),
          { name: '', key: MIXINS_PREFIX, custom: true },
        ],
      },
    }))
  }, [])

  const removeIndexedField = useCallback((index: number) => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        indexedFields: (prev.config.indexedFields || []).filter(
          (_, i) => i !== index
        ),
      },
    }))
  }, [])

  const updateIndexedField = useCallback(
    (index: number, field: keyof RagEmporixFieldConfig, value: string) => {
      setState((prev) => {
        const indexedFields = [...(prev.config.indexedFields || [])]
        indexedFields[index] = { ...indexedFields[index], [field]: value }
        return {
          ...prev,
          config: {
            ...prev.config,
            indexedFields,
          },
        }
      })
    },
    []
  )

  const addFilterField = useCallback(() => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        filterFields: [
          ...(prev.config.filterFields ?? []),
          createEmptyFilterField(),
        ],
      },
    }))
  }, [])

  const removeFilterField = useCallback((index: number) => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        filterFields: (prev.config.filterFields ?? []).filter(
          (_, i) => i !== index
        ),
      },
    }))
  }, [])

  const updateFilterField = useCallback(
    (
      index: number,
      field: keyof Pick<RagEmporixFilterFieldConfig, 'description'>,
      value: string
    ) => {
      setState((prev) => {
        const filterFields = [...(prev.config.filterFields ?? [])]
        filterFields[index] = { ...filterFields[index], [field]: value }
        return {
          ...prev,
          config: {
            ...prev.config,
            filterFields,
          },
        }
      })
    },
    []
  )

  const selectFilterFieldKey = useCallback(
    (index: number, key?: string | null) => {
      setState((prev) => {
        const filterFields = [...(prev.config.filterFields ?? [])]

        if (!key?.trim()) {
          filterFields[index] = createEmptyFilterField()
        } else {
          filterFields[index] = { key }
        }

        return {
          ...prev,
          config: {
            ...prev.config,
            filterFields,
          },
        }
      })
    },
    []
  )

  const restoreTeamsInstallDraft = useCallback(
    (draft: TeamsToolInstallDraft) => {
      setState((prev) => ({
        toolId: draft.toolId?.trim() || prev.toolId,
        toolName: draft.toolName?.trim() || prev.toolName,
        toolType: draft.toolType || prev.toolType || 'teams',
        config: applyTeamsToolDefaults({
          ...prev.config,
          tenantId: draft.tenantId ?? prev.config.tenantId,
        }),
      }))
    },
    []
  )

  const applyTeamsGraphConsent = useCallback(
    (callback: TeamsGraphConsentCallback) => {
      if (callback.status === 'success' && callback.providerTenantId?.trim()) {
        setState((prev) => {
          if (!isCreating && prev.toolType !== 'teams') {
            return prev
          }
          return {
            ...prev,
            toolType: 'teams',
            config: applyTeamsToolDefaults({
              ...(prev.toolType === 'teams' ? prev.config : {}),
              tenantId: callback.providerTenantId?.trim(),
            }),
          }
        })
        clearTeamsToolInstallDraft()
        return
      }

      if (callback.status === 'error') {
        clearTeamsToolInstallDraft()
      }
    },
    [isCreating]
  )

  const loadTeamsInstallDraft = useCallback(
    (installStateId?: string) => readTeamsToolInstallDraft(installStateId),
    []
  )

  const isFormValid =
    isToolFormValidBase({
      toolName: state.toolName,
      toolId: state.toolId,
      toolType: state.toolType,
      config: state.config,
      isCreating,
    }) &&
    (state.toolType !== 'teams' ||
      !state.config.teamId?.trim() ||
      !state.config.tenantId?.trim() ||
      (allToolsLoaded &&
        countTeamsToolsForTeam(
          allTools,
          state.config.teamId,
          state.config.tenantId,
          state.toolId
        ) === 0)) &&
    (state.toolType !== 'slack' ||
      !state.config.teamId?.trim() ||
      (allToolsLoaded &&
        countSlackToolsForTeam(allTools, state.config.teamId, state.toolId) ===
          0))

  const handleSave = useCallback(async () => {
    if (!tool || !isFormValid) {
      return
    }

    const updatedTool: Tool = {
      ...tool,
      id: state.toolId,
      name: state.toolName,
      type: state.toolType,
      config:
        state.toolType === 'file' || state.toolType === 'documentation'
          ? toFileToolConfig()
          : state.toolType === 'rag_emporix'
            ? toRagEmporixToolConfig(state.config)
            : state.toolType === 'search'
              ? toSearchToolConfig(state.config)
              : state.toolType === 'teams'
                ? toTeamsToolConfigForSave(state.config)
                : state.toolType === 'slack'
                  ? toSlackToolConfigForSave(state.config)
                  : state.config,
      enabled: enabledOverride ?? tool.enabled ?? true,
    }

    try {
      setSaving(true)

      await updateToolApi(appState, updatedTool)

      if (state.toolType === 'teams' && onAgentsUpdated && appState) {
        const agents = await getCustomAgents(appState)
        onAgentsUpdated(agents)
      }

      setAllTools((prev) => {
        const exists = prev.some((entry) => entry.id === updatedTool.id)
        if (exists) {
          return prev.map((entry) =>
            entry.id === updatedTool.id ? updatedTool : entry
          )
        }
        return [...prev, updatedTool]
      })

      showSuccess(
        isCreating
          ? t('tool_created_successfully')
          : t('tool_updated_successfully')
      )
      setBaseline(toFormSnapshot(state))
      onSave(updatedTool.id, updatedTool.type)
    } catch (err) {
      const errorMessage = formatApiError(err, t('error_saving_tool'))
      showError(`${t('error_saving_tool')}: ${errorMessage}`)
    } finally {
      setSaving(false)
    }
  }, [
    appState,
    enabledOverride,
    isCreating,
    isFormValid,
    onAgentsUpdated,
    onSave,
    showError,
    showSuccess,
    state,
    t,
    tool,
  ])

  return {
    state,
    saving,
    availableTokens,
    availableFields,
    availableFilterFields,
    customSchemaTypesLoading,
    ragEmporixEntityTypeOptions,
    updateField,
    updateConfig,
    updateAllowedOperations,
    updateRagEmporixEntityType,
    updateNestedConfig,
    updateDeeplyNestedConfig,
    updateEmbeddingDimensions,
    addIndexedField,
    addCustomIndexedField,
    removeIndexedField,
    updateIndexedField,
    addFilterField,
    removeFilterField,
    updateFilterField,
    selectFilterFieldKey,
    handleSave,
    isFormValid,
    isDirty: isFormDirty(state, baseline),
    applyTeamsGraphConsent,
    restoreTeamsInstallDraft,
    loadTeamsInstallDraft,
  }
}
