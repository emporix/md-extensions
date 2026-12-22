import { useState, useCallback, memo } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Message } from 'primereact/message'
import CustomAgentCard from './CustomAgentCard'
import PredefinedAgentCard from './PredefinedAgentCard'
import AddAgentDialog from './AddAgentDialog'
import ImportAgentDialog from './ImportAgentDialog'
import AgentFilters from './AgentFilters'
import { ErrorBoundary } from '../shared/ErrorBoundary'
import { BasePage } from '../shared/BasePage'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import { useAgents } from '../../hooks/useAgents'
import { AgentTemplate, CustomAgent } from '../../types/Agent'
import { filterVisibleAgentTemplates } from '../../utils/agentTemplateBundles'
import ListSection, { type ListSectionPanel } from '../shared/ListSection'
import ListToolbar from '../shared/ListToolbar'
import StatusSwitch from '../shared/StatusSwitch'
import ListStatus from '../shared/ListStatus'
import { buildListColumns, STATUS_COLUMN_WIDTH } from '../shared/listColumns'
import type { ListTableColumn } from '../shared/ListTable'
import { addAgentFromTemplateAction } from './templateActions'
import type { CardAction } from '../shared/BaseCard'
import { useAppState } from '../../contexts/AppStateContext'
import { useCanManageAi } from '../../hooks/useCanManageAi'
import { useListQuery } from '../../hooks/useListQuery'
import { useAgentExport } from '../../hooks/useAgentExport'
import { useAgentListFilters } from '../../hooks/useAgentListFilters'
import {
  AGENTS_LIST_CONFIG,
  TEMPLATES_LIST_CONFIG,
  agentSearchValues,
  toAgentListRow,
  type AgentListRow,
  type TemplateListRow,
} from '../../utils/aiListConfigs'
import {
  actionsColumnWidth,
  filterByQuickSearch,
} from '../../utils/listViewHelpers'
import {
  collectAgentTags,
  matchesAgentListFilters,
} from '../../utils/agentListFilters'

const AgentsView = memo(() => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const appState = useAppState()
  const canManage = useCanManageAi()
  const { query, updateQuery, listSearch } = useListQuery(AGENTS_LIST_CONFIG)
  const { query: templatesQuery, updateQuery: updateTemplatesQuery } =
    useListQuery(TEMPLATES_LIST_CONFIG)
  const isTable = query.view === 'table'
  const { filters, setFilters, clearSearchAndFilters } = useAgentListFilters()
  const { exportAgent, isExporting } = useAgentExport()
  const readOnlyTitle = canManage
    ? undefined
    : t('read_only_manage_scope_required')

  const [showAddAgentDialog, setShowAddAgentDialog] = useState(false)
  const [selectedAgentTemplate, setSelectedAgentTemplate] =
    useState<AgentTemplate | null>(null)
  const [showImportDialog, setShowImportDialog] = useState(false)

  const {
    agents,
    loading,
    error,
    customAgents,
    customAgentsLoading,
    customAgentsError,
    toggleAgentActive,
    toggleCustomAgentActive,
    removeCustomAgent,
    refreshCustomAgents,
    deleteConfirmVisible,
    hideDeleteConfirm,
    confirmDelete,
    forceDeleteConfirmVisible,
    hideForceDeleteConfirm,
    confirmForceDelete,
  } = useAgents()

  const handleAddAgent = useCallback(
    (agentId: string) => {
      const agentTemplate = agents.find((agent) => agent.id === agentId)
      if (agentTemplate) {
        setSelectedAgentTemplate(agentTemplate)
        setShowAddAgentDialog(true)
      }
    },
    [agents]
  )

  const handleSaveAgent = async () => {
    try {
      await refreshCustomAgents()
      setShowAddAgentDialog(false)
      setSelectedAgentTemplate(null)
    } finally {
      setShowAddAgentDialog(false)
      setSelectedAgentTemplate(null)
    }
  }

  const handleCloseDialog = () => {
    setShowAddAgentDialog(false)
    setSelectedAgentTemplate(null)
  }

  const handleAddNewAgent = useCallback(() => {
    void navigate({ pathname: '/agents/add', search: listSearch })
  }, [listSearch, navigate])

  const handleConfigure = useCallback(
    (agent: CustomAgent) => {
      void navigate({
        pathname: `/agents/${agent.id}/edit`,
        search: listSearch,
      })
    },
    [listSearch, navigate]
  )

  const handleImportSuccess = useCallback(async () => {
    await refreshCustomAgents()
  }, [refreshCustomAgents])

  const matchesPanel = (agent: CustomAgent | AgentTemplate) =>
    matchesAgentListFilters(agent, filters)
  // The filter panel belongs to the card view: the tables filter by column instead. Its keys stay
  // in the URL, so switching back to cards brings the same filters back.
  const panel: ListSectionPanel<CustomAgent | AgentTemplate> | undefined =
    isTable
      ? undefined
      : {
          matches: matchesPanel,
          // Tags and status narrow the entries; the template switch only hides a section.
          active: filters.tags.length > 0 || filters.statuses.length > 0,
          onClearAll: clearSearchAndFilters,
        }
  const showTemplates = isTable || filters.showTemplates
  const allTemplates = filterVisibleAgentTemplates(agents)
  const shownCount = [
    ...filterByQuickSearch(customAgents, query.search, agentSearchValues),
    ...(filters.showTemplates
      ? filterByQuickSearch(allTemplates, query.search, agentSearchValues)
      : []),
  ].filter(matchesPanel).length

  const rowActions = ({ entity: agent }: AgentListRow): CardAction[] => [
    {
      icon: 'pi pi-cog',
      label: t('configure'),
      onClick: () => handleConfigure(agent),
      className: 'configure-button',
    },
    {
      icon: 'pi pi-bars',
      label: t('view_logs', 'Logs'),
      onClick: () =>
        navigate({
          pathname: '/logs/sessions',
          search: `?agentId=${encodeURIComponent(agent.id)}`,
        }),
      className: 'view-logs-button',
    },
    {
      icon: 'pi pi-upload',
      label: t('export', 'Export'),
      onClick: () => void exportAgent(agent.id),
      disabled: isExporting(agent.id),
      title: isExporting(agent.id)
        ? t('exporting', 'Exporting...')
        : t('export_agent', 'Export agent'),
      className: 'export-button',
    },
    {
      icon: 'pi pi-trash',
      label: t('remove', 'Remove'),
      onClick: () => removeCustomAgent(agent.id),
      disabled: agent.enabled,
      title: agent.enabled
        ? t('cannot_delete_active_agent', 'Cannot delete active agent')
        : t('remove_agent', 'Remove agent'),
      className: 'remove-button',
      requiresManage: true,
    },
  ]

  const tagsColumn: ListTableColumn<AgentListRow | TemplateListRow> = {
    field: 'tags',
    header: t('tags'),
    filterPlaceholder: t('list_filter_by_tag'),
  }

  const columns = buildListColumns<AgentListRow>(t, {
    name: true,
    middle: [tagsColumn],
    status: (row) => (
      <ListStatus
        testId={`agents-status-${row.id}`}
        enabled={row.status === 'active'}
      />
    ),
  })

  const rowToggle = (row: AgentListRow) => (
    <StatusSwitch
      testId={`agents-toggle-${row.id}`}
      className="ai-list-row-switch"
      showLabel={false}
      enabled={row.status === 'active'}
      canManage={canManage}
      onToggle={(enabled) => void toggleCustomAgentActive(row.id, enabled)}
    />
  )

  const templateColumns = buildListColumns<TemplateListRow>(t, {
    name: true,
    middle: [tagsColumn],
  })

  const templateRowActions = ({ entity }: TemplateListRow): CardAction[] => [
    addAgentFromTemplateAction(t, entity, handleAddAgent),
  ]
  // My Agents reserves room for the enable switch and the most actions any agent row has. The
  // predefined agents table has no status column, so its actions column takes the status and actions
  // width of My Agents: the ID, name and tags columns of both tables line up, and Add Agent sits under
  // the agent actions.
  const agentActionSlots = Math.max(
    0,
    ...customAgents.map(
      (agent) =>
        rowActions(toAgentListRow(agent, appState.contentLanguage)).length
    )
  )
  const templateActionsWidth = `calc(${STATUS_COLUMN_WIDTH} + ${actionsColumnWidth(agentActionSlots, true)})`

  return (
    <BasePage
      loading={loading || customAgentsLoading}
      error={
        error && customAgentsError
          ? `${error} | ${customAgentsError}`
          : error || customAgentsError
      }
      title={t('custom_ai_agents')}
      addButtonLabel={t('add_new_agent')}
      onAdd={handleAddNewAgent}
      addDisabledTitle={readOnlyTitle}
      deleteConfirmVisible={deleteConfirmVisible}
      deleteConfirmTitle={t('delete_agent')}
      deleteConfirmMessage={t('delete_agent_confirmation')}
      onDeleteConfirm={confirmDelete}
      onDeleteCancel={hideDeleteConfirm}
      className="agents"
    >
      <div className="agents-layout">
        {!isTable && (
          <AgentFilters
            filters={filters}
            onChange={setFilters}
            tags={collectAgentTags([...customAgents, ...allTemplates])}
            shownCount={shownCount}
            totalCount={customAgents.length + allTemplates.length}
          />
        )}
        <div className="agents-main">
          {/* My Agents Section: title, quick search, view switch and import in one row */}
          <div className="my-agents-section">
            <ListToolbar
              id="agents"
              title={<h2 className="section-title">{t('my_agents')}</h2>}
              search={query.search}
              onSearchChange={(search) => updateQuery({ search })}
              view={query.view}
              onViewChange={(view) => updateQuery({ view })}
              actions={
                <button
                  type="button"
                  className="import-action-button"
                  onClick={() => setShowImportDialog(true)}
                  disabled={!canManage}
                  title={readOnlyTitle ?? t('import_agent')}
                  aria-label={t('import_agent')}
                  data-testid="agents-importButton"
                >
                  <i className="pi pi-download"></i>
                </button>
              }
            />

            {customAgentsError ? (
              <Message severity="error" text={customAgentsError} />
            ) : (
              <ListSection
                id="agents"
                items={customAgents}
                searchValues={agentSearchValues}
                query={query}
                onQueryChange={updateQuery}
                canManage={canManage}
                showToolbar={false}
                panel={panel}
                emptyState={
                  <div className="no-agents-message">
                    <p>{t('no_custom_agents')}</p>
                  </div>
                }
                renderCards={(visibleAgents) => (
                  <div className="agents-grid">
                    {visibleAgents.map((agent) => (
                      <CustomAgentCard
                        key={agent.id}
                        agent={agent}
                        onToggleActive={toggleCustomAgentActive}
                        onConfigure={handleConfigure}
                        onRemove={removeCustomAgent}
                        canManage={canManage}
                      />
                    ))}
                  </div>
                )}
                table={{
                  config: AGENTS_LIST_CONFIG,
                  columns,
                  toRow: (agent) =>
                    toAgentListRow(agent, appState.contentLanguage),
                  onRowClick: (row) => handleConfigure(row.entity),
                  rowActions,
                  rowToggle,
                  actionSlots: agentActionSlots,
                }}
              />
            )}
          </div>

          {/* Predefined Agents Section: cards or a table like My Agents; the card view's panel can hide it */}
          {showTemplates && (
            <div className="predefined-agents-section">
              <div className="predefined-agents-header">
                <h2 className="section-title">{t('predefined_agents')}</h2>
                <p className="section-description">
                  {t('predefined_agents_description')}
                </p>
              </div>

              {error ? (
                <Message severity="error" text={error} />
              ) : (
                <ListSection
                  id="agentTemplates"
                  items={allTemplates}
                  searchValues={agentSearchValues}
                  query={templatesQuery}
                  onQueryChange={updateTemplatesQuery}
                  canManage={canManage}
                  showToolbar={false}
                  panel={panel}
                  emptyState={null}
                  renderCards={(templates) => (
                    <div className="agents-grid">
                      {templates.map((agent) => (
                        <PredefinedAgentCard
                          key={agent.id}
                          agent={agent}
                          onToggleActive={toggleAgentActive}
                          onAddAgent={handleAddAgent}
                          canManage={canManage}
                        />
                      ))}
                    </div>
                  )}
                  table={{
                    config: TEMPLATES_LIST_CONFIG,
                    columns: templateColumns,
                    toRow: (agent) =>
                      toAgentListRow(agent, appState.contentLanguage),
                    onRowClick: (row) => {
                      if (canManage) {
                        handleAddAgent(row.id)
                      }
                    },
                    rowActions: templateRowActions,
                    actionsWidth: templateActionsWidth,
                    labelledActions: true,
                  }}
                />
              )}
            </div>
          )}
        </div>
      </div>

      <AddAgentDialog
        visible={showAddAgentDialog}
        agentTemplate={selectedAgentTemplate}
        templates={agents}
        onHide={handleCloseDialog}
        onSave={handleSaveAgent}
      />

      <ImportAgentDialog
        visible={showImportDialog}
        onHide={() => setShowImportDialog(false)}
        onImport={handleImportSuccess}
      />

      <ErrorBoundary>
        <ConfirmDialog
          visible={forceDeleteConfirmVisible}
          title={t('force_delete_agent')}
          message={t('force_delete_agent_message')}
          onConfirm={confirmForceDelete}
          onHide={hideForceDeleteConfirm}
          confirmLabel={t('force_delete')}
          severity="warning"
        />
      </ErrorBoundary>
    </BasePage>
  )
})

export default AgentsView
