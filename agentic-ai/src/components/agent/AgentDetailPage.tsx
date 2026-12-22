import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useParams } from 'react-router'
import { SecondaryButton } from '@emporix/component-library'
import { Button } from 'primereact/button'
import { Message } from 'primereact/message'
import { ProgressSpinner } from 'primereact/progressspinner'
import StatusSwitch from '../shared/StatusSwitch'
import ReadOnlyForm from '../shared/ReadOnlyForm'
import { useCanManageAi } from '../../hooks/useCanManageAi'
import { useDetailEnableToggle } from '../../hooks/useDetailEnableToggle'
import { enabledPatch } from '../../utils/enableToggle'
import {
  CustomAgent,
  LocalizedString,
  McpServer,
  NativeTool,
  AgentCollaboration,
} from '../../types/Agent'
import { useAppState } from '../../contexts/AppStateContext'
import { useAppliedGeneration } from '../../contexts/AppliedGenerationContext'
import { AiGeneratedNotice } from '../shared/AiGeneratedNotice'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import { AgentBasicInfo } from './agent-config/AgentBasicInfo'
import { TriggersSection } from './agent-config/TriggersSection'
import { ToolsSection } from './agent-config/ToolsSection'
import { ModelSection } from './agent-config/ModelSection'
import { CollaborationSection } from './agent-config/CollaborationSection'
import { AgentSaveWithChangeNote } from './agent-config/AgentSaveWithChangeNote'
import { ConversationsTab } from '../shared/ConversationsTab'
import { AgentVersionsTab } from './agent-versions/AgentVersionsTab'
import { useAgentConfig } from '../../hooks/useAgentConfig'
import { useFeatureToggles } from '../../contexts/FeatureTogglesContext'
import { useAgentToolsCatalog } from '../../hooks/useAgentToolsCatalog'
import { useAgentTokensCatalog } from '../../hooks/useAgentTokensCatalog'
import { useAgentOAuthCatalog } from '../../hooks/useAgentOAuthCatalog'
import { useLlmModelsCatalog } from '../../hooks/useLlmModelsCatalog'
import { useCommerceEvents } from '../../hooks/useCommerceEvents'
import { useMyIamScopes } from '../../hooks/useMyIamScopes'
import { useListReturnSearch } from '../../hooks/useListQuery'
import {
  cleanAgentForConfig,
  createEmptyAgent,
  getLocalizedValue,
} from '../../utils/agentHelpers'
import {
  getCustomAgent,
  getCustomAgents,
  patchCustomAgent,
} from '../../services/agentService'
import { AppliedGenerationProvider } from '../../contexts/AppliedGenerationContext'
import {
  AI_ASSISTANT_AGENT_ID,
  CHAT_AGENT_QUERY_PARAM,
  canAddChatTag,
  withChatTag,
} from '../../utils/agentChatHelpers'
import { RoutableAgentsSection } from './agent-config/RoutableAgentsSection'
import { getEntityLoadErrorMessage } from '../../utils/errorHelpers'
import { hasConversations } from '../../services/conversationsService'
import type { AgentCommerceFilterDsl } from '../../utils/agentFilterDslHelpers'

const BASE_TABS = [
  { key: 'general', labelKey: 'general' },
  { key: 'model', labelKey: 'model' },
  { key: 'triggers', labelKey: 'triggers_and_constraints' },
  { key: 'tools', labelKey: 'tools' },
  { key: 'collaboration', labelKey: 'collaboration' },
] as const

type AgentDetailTab =
  | (typeof BASE_TABS)[number]['key']
  | 'versions'
  | 'conversations'

const AgentDetailContent: React.FC = () => {
  const appState = useAppState()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const listReturnSearch = useListReturnSearch()
  const location = useLocation()
  const { agentId } = useParams<{ agentId: string }>()
  const { clearAppliedGenerations } = useAppliedGeneration()
  const isCreating = location.pathname.endsWith('/add')

  const [agent, setAgent] = useState<CustomAgent | null>(null)
  const [enabledOverride, setEnabledOverride] = useState<boolean>()

  useEffect(() => {
    setEnabledOverride(undefined)
  }, [agent])
  const [availableAgents, setAvailableAgents] = useState<CustomAgent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<AgentDetailTab>('general')
  const [showConversationsTab, setShowConversationsTab] = useState(false)
  const [saveChangeNote, setSaveChangeNote] = useState('')

  useEffect(() => {
    if (isCreating) {
      setAgent(createEmptyAgent(appState.contentLanguage))
      setError(null)
      setLoading(true)

      let cancelled = false

      ;(async () => {
        try {
          const agents = await getCustomAgents(appState)
          if (!cancelled) {
            setAvailableAgents(agents)
          }
        } catch {
          if (!cancelled) {
            setAvailableAgents([])
          }
        } finally {
          if (!cancelled) {
            setLoading(false)
          }
        }
      })()

      return () => {
        cancelled = true
      }
    }

    if (!agentId) {
      setError(t('agent_not_found'))
      setAgent(null)
      setLoading(false)
      return
    }

    let cancelled = false

    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const [fetchedAgent, agents] = await Promise.all([
          getCustomAgent(appState, agentId),
          getCustomAgents(appState),
        ])
        if (cancelled) return

        setAvailableAgents(agents)
        setAgent(cleanAgentForConfig(fetchedAgent))
      } catch (err) {
        if (!cancelled) {
          setError(
            getEntityLoadErrorMessage(
              err,
              {
                notFoundKey: 'agent_not_found',
                errorKey: 'error_loading_agent',
              },
              t
            )
          )
          setAgent(null)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [agentId, appState, isCreating, t])

  useEffect(() => {
    if (!appState || isCreating || !agentId?.trim()) {
      setShowConversationsTab(false)
      return
    }

    let cancelled = false

    ;(async () => {
      try {
        const exists = await hasConversations(appState, { agentId })
        if (!cancelled) {
          setShowConversationsTab(exists)
        }
      } catch {
        if (!cancelled) {
          setShowConversationsTab(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [agentId, appState, isCreating])

  const visibleTabs = useMemo(() => {
    const tabs: Array<{ key: AgentDetailTab; labelKey: string }> = [
      ...BASE_TABS,
    ]
    if (!isCreating) {
      tabs.push({ key: 'versions', labelKey: 'agent_versions' })
    }
    if (showConversationsTab) {
      tabs.push({ key: 'conversations', labelKey: 'conversations' })
    }
    return tabs
  }, [isCreating, showConversationsTab])

  useEffect(() => {
    if (!visibleTabs.some((tab) => tab.key === activeTab)) {
      setActiveTab('general')
    }
  }, [activeTab, visibleTabs])

  const {
    tools: catalogTools,
    mcpServers: catalogMcpServers,
    toolsLoading,
    mcpServersLoading,
  } = useAgentToolsCatalog()

  const { tokens: catalogTokens, loading: tokensLoading } =
    useAgentTokensCatalog()

  const { oauths: catalogOAuths, loading: oauthsLoading } =
    useAgentOAuthCatalog()

  const {
    modelsByProvider,
    loading: modelsLoading,
    error: modelsError,
    hasFetched: modelsFetched,
  } = useLlmModelsCatalog()

  const {
    events: commerceEventCatalog,
    loading: commerceCatalogLoading,
    error: commerceCatalogError,
  } = useCommerceEvents()

  const { toggles } = useFeatureToggles()

  const handleNavigateBack = useCallback(() => {
    void navigate({ pathname: '/agents', search: listReturnSearch })
  }, [listReturnSearch, navigate])

  const handleSaveSuccess = useCallback(
    async (savedAgent: CustomAgent) => {
      const id = savedAgent.id?.trim()
      if (!id) {
        return
      }

      if (isCreating) {
        void navigate(
          {
            pathname: `/agents/${encodeURIComponent(id)}/edit`,
            search: listReturnSearch,
          },
          { replace: true }
        )
        return
      }

      try {
        const fetchedAgent = await getCustomAgent(appState, id)
        setAgent(cleanAgentForConfig(fetchedAgent))
        setSaveChangeNote('')
      } catch (err) {
        console.error(err)
      }
    },
    [appState, isCreating, listReturnSearch, navigate]
  )

  const handleVersionRolledBack = useCallback(async () => {
    clearAppliedGenerations()
    if (!appState || !agentId?.trim()) {
      return
    }

    try {
      const fetchedAgent = await getCustomAgent(appState, agentId)
      setAgent(cleanAgentForConfig(fetchedAgent))
    } catch (err) {
      console.error(err)
      setError(
        getEntityLoadErrorMessage(
          err,
          {
            notFoundKey: 'agent_not_found',
            errorKey: 'error_loading_agent',
          },
          t
        )
      )
    }
  }, [appState, agentId, clearAppliedGenerations, t])

  const {
    state,
    saving,
    updateField,
    handleSave,
    isFormValid,
    isDirty,
    showDisableConfirm,
    disableConfirmMessage,
    handleConfirmDisable,
    handleCancelDisable,
  } = useAgentConfig({
    agent,
    availableTools: catalogTools,
    onSave: handleSaveSuccess,
    enabledOverride,
  })

  const canManage = useCanManageAi()
  const agentEnabled = enabledOverride ?? agent?.enabled ?? true
  const persistedAgentId = agent?.id ?? ''
  const patchAgentEnabled = useCallback(
    (enabled: boolean) =>
      patchCustomAgent(appState, persistedAgentId, enabledPatch(enabled)),
    [appState, persistedAgentId]
  )
  const enableToggle = useDetailEnableToggle({
    enabled: agentEnabled,
    onEnabledChange: setEnabledOverride,
    patch: patchAgentEnabled,
  })

  const isCommerceTriggerSelected =
    state.triggerTypes.includes('commerce_events')
  const {
    scopes: iamScopes,
    loading: iamScopesLoading,
    error: iamScopesLoadError,
  } = useMyIamScopes(isCommerceTriggerSelected)

  const agentDisplayName = useMemo(() => {
    const localizedName = getLocalizedValue(
      state.agentName,
      appState.contentLanguage
    )
    if (localizedName.trim()) {
      return localizedName
    }
    return isCreating ? t('new_agent') : state.agentId || t('new_agent')
  }, [state.agentName, state.agentId, appState.contentLanguage, isCreating, t])

  const handleFieldChange = (
    field: string,
    value:
      | string
      | boolean
      | string[]
      | LocalizedString
      | AgentCommerceFilterDsl
      | McpServer[]
      | NativeTool[]
      | AgentCollaboration[]
      | null
  ) => {
    updateField(field, value)
  }

  const renderTabContent = () => {
    if (activeTab === 'general') {
      return (
        <div className="agent-detail-tab-panel">
          <h2 className="agent-detail-section-title">{t('general')}</h2>
          <section className="agent-detail-section">
            <AgentBasicInfo
              agentId={state.agentId}
              agentName={state.agentName}
              description={state.description}
              prompt={state.prompt}
              outputFormat={state.outputFormat}
              tags={state.tags}
              selectedIcon={state.selectedIcon}
              templatePrompt={state.templatePrompt}
              isEditing={!isCreating && !!agent?.id}
              onFieldChange={handleFieldChange}
              onAddChatTag={
                canAddChatTag({
                  agentId: state.agentId,
                  tags: state.tags,
                  triggerTypes: state.triggerTypes,
                })
                  ? () => updateField('tags', withChatTag(state.tags))
                  : undefined
              }
            />
          </section>
          {!isCreating && agent?.id === AI_ASSISTANT_AGENT_ID && (
            <section className="agent-detail-section">
              <RoutableAgentsSection agents={availableAgents} />
            </section>
          )}
        </div>
      )
    }

    if (activeTab === 'triggers') {
      return (
        <TriggersSection
          triggerTypes={state.triggerTypes}
          commerceEvents={state.commerceEvents}
          commerceEventFilter={state.commerceEventFilter}
          eventScopes={state.eventScopes}
          requiredScopes={state.requiredScopes}
          onFieldChange={handleFieldChange}
          commerceEventCatalog={commerceEventCatalog}
          commerceCatalogLoading={commerceCatalogLoading}
          commerceCatalogError={commerceCatalogError}
          iamScopes={iamScopes}
          iamScopesLoading={iamScopesLoading}
          iamScopesLoadError={iamScopesLoadError}
          msTeamsEnabled={toggles.msTeams}
        />
      )
    }

    if (activeTab === 'tools') {
      return (
        <ToolsSection
          mcpServers={state.mcpServers}
          nativeTools={state.nativeTools}
          availableTools={catalogTools}
          availableMcpServers={catalogMcpServers}
          toolsLoading={toolsLoading}
          mcpServersLoading={mcpServersLoading}
          onFieldChange={handleFieldChange}
        />
      )
    }

    if (activeTab === 'model') {
      return (
        <ModelSection
          provider={state.provider}
          model={state.model}
          temperature={state.temperature}
          disableTemperature={state.disableTemperature}
          maxTokens={state.maxTokens}
          tokenId={state.tokenId}
          recursionLimit={state.recursionLimit}
          enableMemory={state.enableMemory}
          selfHostedUrl={state.selfHostedUrl}
          baseProvider={state.baseProvider}
          selfHostedUseOAuth={state.selfHostedUseOAuth}
          selfHostedAuthHeaderName={state.selfHostedAuthHeaderName}
          selfHostedTokenId={state.selfHostedTokenId}
          oauthId={state.oauthId}
          fileProcessingUseResponsesApi={state.fileProcessingUseResponsesApi}
          fileProcessingExtraModelKey={state.fileProcessingExtraModelKey}
          additionalParamsJson={state.additionalParamsJson}
          modelsByProvider={modelsByProvider}
          modelsLoading={modelsLoading}
          modelsFetched={modelsFetched}
          modelsError={modelsError}
          tokens={catalogTokens}
          tokensLoading={tokensLoading}
          oauths={catalogOAuths}
          oauthsLoading={oauthsLoading}
          isCreateMode={isCreating}
          onFieldChange={handleFieldChange}
        />
      )
    }

    if (activeTab === 'collaboration') {
      return (
        <CollaborationSection
          collaborations={state.agentCollaborations}
          onChange={(collaborations) =>
            updateField('agentCollaborations', collaborations)
          }
          availableAgents={availableAgents}
          currentAgentId={state.agentId || agent?.id}
        />
      )
    }

    if (activeTab === 'versions' && agentId) {
      return (
        <div className="agent-detail-tab-panel">
          <h2 className="agent-detail-section-title">{t('agent_versions')}</h2>
          <AgentVersionsTab
            key={agent?.metadata?.version ?? 'current'}
            agentId={agentId}
            canManage={canManage}
            onRolledBack={() => {
              void handleVersionRolledBack()
            }}
          />
        </div>
      )
    }

    if (activeTab === 'conversations') {
      return (
        <div className="agent-detail-tab-panel">
          <h2 className="agent-detail-section-title">{t('conversations')}</h2>
          <p className="tool-detail-section-description">
            {t('conversations_tab_hint')}
          </p>
          <ConversationsTab
            agents={availableAgents}
            agentId={state.agentId}
            enabled={!isCreating && !!agentId?.trim()}
          />
        </div>
      )
    }

    return null
  }

  if (loading) {
    return (
      <div className="agent-detail-page">
        <div className="agent-detail-loading">
          <ProgressSpinner />
          <p>{t('loading_agents')}</p>
        </div>
      </div>
    )
  }

  if (error || !agent) {
    return (
      <div className="agent-detail-page">
        <div className="agent-detail-sticky-header">
          <div className="agent-detail-header">
            <div className="agent-detail-header-left">
              <button
                type="button"
                onClick={handleNavigateBack}
                className="details-back-button"
                aria-label={t('back_to_agents')}
              >
                <i className="pi pi-arrow-left" />
              </button>
              <span className="agent-detail-title-label page-title">
                {t('agent')}
              </span>
            </div>
          </div>
        </div>
        <Message
          severity="error"
          text={error ?? t('agent_not_found')}
          className="agent-detail-error-message"
        />
      </div>
    )
  }

  return (
    <div className="agent-detail-page">
      <div className="agent-detail-sticky-header">
        <div className="agent-detail-header">
          <div className="agent-detail-header-main">
            <div className="agent-detail-header-left">
              <button
                type="button"
                onClick={handleNavigateBack}
                className="details-back-button"
                aria-label={t('back_to_agents')}
              >
                <i className="pi pi-arrow-left" />
              </button>
              <h1 className="agent-detail-title page-title">
                <span className="agent-detail-title-text">
                  <span className="agent-detail-title-prefix">
                    {t('agent')}{' '}
                  </span>
                  <span className="agent-detail-title-name">
                    {agentDisplayName}
                  </span>
                </span>
              </h1>
              {!isCreating && (
                <StatusSwitch
                  className="detail-enable-switch"
                  testId="agentDetail-enableSwitch"
                  enabled={agentEnabled}
                  canManage={canManage}
                  disabled={enableToggle.toggling}
                  onToggle={(enabled) => void enableToggle.toggle(enabled)}
                />
              )}
            </div>
            <p className="agent-detail-subtitle">
              {t('agent_config_panel_subtitle')}
            </p>
          </div>
          <div className="agent-detail-header-right">
            {isCreating ? (
              <Button
                type="button"
                label={t('save')}
                className="agent-detail-save-btn"
                onClick={() => {
                  void handleSave()
                }}
                disabled={!canManage || saving || !isFormValid || !isDirty}
                loading={saving}
              />
            ) : (
              <AgentSaveWithChangeNote
                saving={saving}
                disabled={!canManage || !isFormValid || !isDirty}
                changeNote={saveChangeNote}
                onChangeNote={setSaveChangeNote}
                onSave={() => {
                  void handleSave(saveChangeNote)
                }}
              />
            )}
          </div>
        </div>

        <div className="agent-detail-tab-bar-row">
          <nav className="agent-detail-tab-bar" aria-label={t('agent_tabs')}>
            {visibleTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`agent-detail-tab${activeTab === tab.key ? ' agent-detail-tab-active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {t(tab.labelKey)}
              </button>
            ))}
          </nav>
          {toggles.aiAgentChat ? (
            <SecondaryButton
              className="agent-detail-test-btn"
              disabled={isCreating || !agent.id?.trim() || !agentEnabled}
              onClick={() => {
                const id = agent.id?.trim()
                if (!id || !agentEnabled) {
                  return
                }
                window.location.href = `${window.location.pathname}#/assistants?${CHAT_AGENT_QUERY_PARAM}=${encodeURIComponent(id)}`
              }}
            >
              <i className="pi pi-play" aria-hidden="true" />
              {t('agent_test')}
            </SecondaryButton>
          ) : null}
        </div>
      </div>

      <div className="agent-detail-content">
        {activeTab !== 'conversations' && (
          <AiGeneratedNotice variant="long" placement="detail" />
        )}
        {activeTab === 'conversations' || activeTab === 'versions' ? (
          renderTabContent()
        ) : (
          <ReadOnlyForm id="agentDetail" readOnly={!canManage}>
            {renderTabContent()}
          </ReadOnlyForm>
        )}
      </div>

      <ConfirmDialog
        visible={showDisableConfirm}
        title={t('confirm_save_agent')}
        message={t('confirm_disable_agent_message')}
        detail={disableConfirmMessage}
        confirmLabel={t('save_and_deactivate')}
        cancelLabel={t('cancel')}
        onConfirm={handleConfirmDisable}
        onHide={handleCancelDisable}
        severity="warning"
      />
    </div>
  )
}

const AgentDetailPage: React.FC = () => {
  const { agentId } = useParams<{ agentId: string }>()
  return (
    <AppliedGenerationProvider scopeId={agentId ?? 'new'}>
      <AgentDetailContent />
    </AppliedGenerationProvider>
  )
}

export default AgentDetailPage
