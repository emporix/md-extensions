import React, { useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import ToolCard from './ToolCard'
import { BasePage } from '../shared/BasePage'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import ListSection from '../shared/ListSection'
import StatusSwitch from '../shared/StatusSwitch'
import ListStatus from '../shared/ListStatus'
import { buildListColumns } from '../shared/listColumns'
import type { CardAction } from '../shared/BaseCard'
import { Tool } from '../../types/Tool'
import { useTools } from '../../hooks/useTools'
import { useAppState } from '../../contexts/AppStateContext'
import { useToast } from '../../contexts/ToastContext'
import { reindex } from '../../services/indexingService'
import { resolveToolRagEntityType } from '../../utils/ragEmporixToolHelpers'
import { useReindexJobs } from '../../hooks/useReindexJobs'
import { useCanManageAi } from '../../hooks/useCanManageAi'
import { useListQuery } from '../../hooks/useListQuery'
import {
  TOOLS_LIST_CONFIG,
  toToolListRow,
  toolSearchValues,
  type ToolListRow,
} from '../../utils/aiListConfigs'
import { getToolTypeLabel } from '../../utils/toolHelpers'

const ToolsPage: React.FC = () => {
  const appState = useAppState()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { showSuccess, showError } = useToast()
  const canManage = useCanManageAi()
  const { query, updateQuery, listSearch } = useListQuery(TOOLS_LIST_CONFIG)

  const {
    tools,
    loading,
    error,
    removeTool,
    toggleToolActive,
    deleteConfirmVisible,
    hideDeleteConfirm,
    confirmDelete,
    forceDeleteConfirmVisible,
    hideForceDeleteConfirm,
    confirmForceDelete,
    forceToggleConfirmVisible,
    hideForceToggleConfirm,
    confirmForceToggle,
  } = useTools()
  const { disabledReindexEntityTypes, startPollingJob } = useReindexJobs({
    onJobComplete: (status) => {
      if (status === 'SUCCESS') {
        showSuccess(t('reindex_completed_successfully'))
      } else {
        showError(t('reindex_job_failed'))
      }
    },
  })
  const [reindexConfirmVisible, setReindexConfirmVisible] = useState(false)
  const [toolToReindex, setToolToReindex] = useState<Tool | null>(null)

  const handleConfigure = useCallback(
    (tool: Tool) => {
      void navigate({ pathname: `/tools/${tool.id}/edit`, search: listSearch })
    },
    [listSearch, navigate]
  )

  const handleAddNewTool = useCallback(() => {
    void navigate({ pathname: '/tools/add', search: listSearch })
  }, [listSearch, navigate])

  const handleReindex = (tool: Tool) => {
    setToolToReindex(tool)
    setReindexConfirmVisible(true)
  }

  const hideReindexConfirm = () => {
    setReindexConfirmVisible(false)
    setToolToReindex(null)
  }

  const confirmReindex = async () => {
    if (!toolToReindex) return

    const entityType = resolveToolRagEntityType(toolToReindex)
    const hasConfiguredEntityType = !!(
      toolToReindex.config.entityType?.trim() ||
      toolToReindex.config.emporixNativeToolConfig?.entityType?.trim()
    )

    if (!hasConfiguredEntityType) {
      showError(t('entity_type_missing'))
      hideReindexConfirm()
      return
    }

    hideReindexConfirm()

    try {
      const job = await reindex(appState, entityType, true)
      showSuccess(t('reindex_triggered_successfully'))
      startPollingJob(job.id, entityType)
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : t('failed_to_trigger_reindex')
      showError(`${t('error_triggering_reindex')}: ${errorMessage}`)
    }
  }

  const isReindexBusy = (tool: Tool) =>
    disabledReindexEntityTypes.has(resolveToolRagEntityType(tool).toLowerCase())

  // From the right: remove, configure, re-index (only RAG and search tools have it).
  const rowActions = ({ entity: tool }: ToolListRow): CardAction[] => [
    ...(tool.type === 'rag_emporix' || tool.type === 'search'
      ? [
          {
            icon: 'pi pi-refresh',
            label: t('reindex'),
            onClick: () => handleReindex(tool),
            className: 'reindex-button',
            disabled: isReindexBusy(tool),
            title: isReindexBusy(tool)
              ? t('reindex_job_already_in_progress')
              : t('reindex'),
          },
        ]
      : []),
    {
      icon: 'pi pi-cog',
      label: t('configure'),
      onClick: () => handleConfigure(tool),
      className: 'configure-button',
    },
    {
      icon: 'pi pi-trash',
      label: t('remove'),
      onClick: () => removeTool(tool.id),
      disabled: tool.enabled !== false,
      title:
        tool.enabled !== false
          ? t('cannot_delete_active_tool')
          : t('remove_tool'),
      className: 'remove-button',
      requiresManage: true,
    },
  ]

  const columns = buildListColumns<ToolListRow>(t, {
    name: true,
    middle: [
      {
        field: 'type',
        header: t('type'),
        body: (row) => getToolTypeLabel(t, row.type),
        optionLabel: (value) => getToolTypeLabel(t, value),
        filterPlaceholder: t('list_select_type'),
      },
    ],
    status: (row) => (
      <ListStatus
        testId={`tools-status-${row.id}`}
        enabled={row.status === 'active'}
      />
    ),
  })

  const rowToggle = (row: ToolListRow) => (
    <StatusSwitch
      testId={`tools-toggle-${row.id}`}
      className="ai-list-row-switch"
      showLabel={false}
      enabled={row.status === 'active'}
      canManage={canManage}
      onToggle={(enabled) => void toggleToolActive(row.id, enabled)}
    />
  )

  return (
    <BasePage
      loading={loading}
      error={error}
      title={t('tools')}
      addButtonLabel={t('add_new_tool')}
      onAdd={handleAddNewTool}
      addDisabledTitle={
        canManage ? undefined : t('read_only_manage_scope_required')
      }
      deleteConfirmVisible={deleteConfirmVisible}
      deleteConfirmTitle={t('delete_tool')}
      deleteConfirmMessage={t('delete_tool_confirmation')}
      onDeleteConfirm={confirmDelete}
      onDeleteCancel={hideDeleteConfirm}
      className="tools"
    >
      <ListSection
        id="tools"
        items={tools}
        searchValues={toolSearchValues}
        query={query}
        onQueryChange={updateQuery}
        canManage={canManage}
        emptyState={
          <div className="state-empty">
            <p>{t('no_tools')}</p>
          </div>
        }
        renderCards={(visibleTools) => (
          <div className="agents-grid">
            {visibleTools.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                onToggleActive={toggleToolActive}
                onConfigure={handleConfigure}
                onRemove={removeTool}
                onReindex={handleReindex}
                isReindexInProgress={isReindexBusy(tool)}
                canManage={canManage}
              />
            ))}
          </div>
        )}
        table={{
          config: TOOLS_LIST_CONFIG,
          columns,
          toRow: toToolListRow,
          onRowClick: (row) => handleConfigure(row.entity),
          rowActions,
          rowToggle,
        }}
      />

      <ConfirmDialog
        visible={reindexConfirmVisible}
        onHide={hideReindexConfirm}
        onConfirm={confirmReindex}
        title={t('reindex_tool')}
        message={t('reindex_confirmation')}
        confirmLabel={t('reindex')}
        severity="primary"
      />

      <ConfirmDialog
        visible={forceDeleteConfirmVisible}
        title={t('force_delete_tool')}
        message={t('force_delete_tool_message')}
        onConfirm={confirmForceDelete}
        onHide={hideForceDeleteConfirm}
        confirmLabel={t('force_delete')}
        severity="warning"
      />

      <ConfirmDialog
        visible={forceToggleConfirmVisible}
        title={t('force_disable_tool')}
        message={t('force_disable_tool_message')}
        onConfirm={confirmForceToggle}
        onHide={hideForceToggleConfirm}
        confirmLabel={t('force_disable')}
        severity="warning"
      />
    </BasePage>
  )
}

export default ToolsPage
