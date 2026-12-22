import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import McpCard from './McpCard'
import { BasePage } from '../shared/BasePage'
import { McpServer } from '../../types/Mcp'
import { useMcp } from '../../hooks/useMcp'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import ListSection from '../shared/ListSection'
import StatusSwitch from '../shared/StatusSwitch'
import type { ListTableColumn } from '../shared/ListTable'
import type { CardAction } from '../shared/BaseCard'
import { useCanManageAi } from '../../hooks/useCanManageAi'
import { useListQuery } from '../../hooks/useListQuery'
import {
  MCP_LIST_CONFIG,
  mcpSearchValues,
  toMcpListRow,
  type McpListRow,
} from '../../utils/aiListConfigs'
import {
  getDynamicMcpToolCounts,
  getMcpServerBadgeLabel,
  getMcpTransportLabel,
  isDynamicMcpServer,
} from '../../utils/mcpHelpers'

const McpPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const canManage = useCanManageAi()
  const { query, updateQuery, listSearch } = useListQuery(MCP_LIST_CONFIG)
  const {
    mcpServers,
    loading,
    error,
    removeMcpServer,
    toggleMcpServerActive,
    deleteConfirmVisible,
    hideDeleteConfirm,
    confirmDelete,
    forceDeleteConfirmVisible,
    hideForceDeleteConfirm,
    confirmForceDelete,
    forceToggleConfirmVisible,
    hideForceToggleConfirm,
    confirmForceToggle,
  } = useMcp()

  const handleConfigure = useCallback(
    (mcpServer: McpServer) => {
      void navigate({
        pathname: `/mcp/${mcpServer.id}/edit`,
        search: listSearch,
      })
    },
    [listSearch, navigate]
  )

  const handleAddNewMcpServer = useCallback(() => {
    void navigate({ pathname: '/mcp/add', search: listSearch })
  }, [listSearch, navigate])

  const cannotEnable = (server: McpServer) =>
    isDynamicMcpServer(server) &&
    server.enabled === false &&
    getDynamicMcpToolCounts(server).enabled === 0

  const mcpTypeLabel = (value: string) =>
    value === 'dynamic' ? t('dynamic_mcp_tag') : getMcpTransportLabel(t, value)

  const rowActions = ({ entity: server }: McpListRow): CardAction[] => [
    {
      icon: 'pi pi-cog',
      label: t('configure'),
      onClick: () => handleConfigure(server),
      className: 'configure-button',
    },
    {
      icon: 'pi pi-trash',
      label: t('remove'),
      onClick: () => removeMcpServer(server.id),
      disabled: server.enabled !== false,
      title:
        server.enabled !== false
          ? t('cannot_delete_active_mcp')
          : t('remove_mcp'),
      className: 'remove-button',
      requiresManage: true,
    },
  ]

  const columns: ListTableColumn<McpListRow>[] = [
    {
      field: 'name',
      header: t('name'),
      filterPlaceholder: t('list_filter_by_name'),
    },
    {
      field: 'id',
      header: t('list_column_id'),
      filterPlaceholder: t('list_filter_by_id'),
    },
    {
      field: 'type',
      header: t('type'),
      body: (row) => getMcpServerBadgeLabel(t, row.entity),
      optionLabel: mcpTypeLabel,
      filterPlaceholder: t('list_select_type'),
    },
    {
      field: 'status',
      header: t('status'),
      body: (row) => (
        <StatusSwitch
          testId={`mcp-status-${row.id}`}
          enabled={row.status === 'active'}
          canManage={canManage}
          disabled={cannotEnable(row.entity)}
          disabledTitle={t('mcp_validation_enabled_tool_required')}
          onToggle={(enabled) => void toggleMcpServerActive(row.id, enabled)}
        />
      ),
      optionLabel: (value) => t(value),
      filterPlaceholder: t('select_status'),
    },
  ]

  return (
    <BasePage
      loading={loading}
      error={error}
      title={t('mcp_servers')}
      addButtonLabel={t('add_new_mcp_server')}
      onAdd={handleAddNewMcpServer}
      addDisabledTitle={
        canManage ? undefined : t('read_only_manage_scope_required')
      }
      deleteConfirmVisible={deleteConfirmVisible}
      deleteConfirmTitle={t('delete_mcp_server')}
      deleteConfirmMessage={t('delete_mcp_server_confirmation')}
      onDeleteConfirm={confirmDelete}
      onDeleteCancel={hideDeleteConfirm}
      className="mcp"
    >
      <ListSection
        id="mcp"
        items={mcpServers}
        searchValues={mcpSearchValues}
        query={query}
        onQueryChange={updateQuery}
        canManage={canManage}
        emptyState={
          <div className="mcp-empty-state">
            <p>{t('no_mcp_servers')}</p>
          </div>
        }
        renderCards={(visibleServers) => (
          <div className="agents-grid">
            {visibleServers.map((mcpServer) => (
              <McpCard
                key={mcpServer.id}
                mcpServer={mcpServer}
                onToggleActive={toggleMcpServerActive}
                onConfigure={handleConfigure}
                onRemove={removeMcpServer}
                canManage={canManage}
              />
            ))}
          </div>
        )}
        table={{
          config: MCP_LIST_CONFIG,
          columns,
          toRow: toMcpListRow,
          onRowClick: (row) => handleConfigure(row.entity),
          rowActions,
        }}
      />

      <ConfirmDialog
        visible={forceDeleteConfirmVisible}
        title={t('force_delete_mcp')}
        message={t('force_delete_mcp_message')}
        onConfirm={confirmForceDelete}
        onHide={hideForceDeleteConfirm}
        confirmLabel={t('force_delete')}
        severity="warning"
      />

      <ConfirmDialog
        visible={forceToggleConfirmVisible}
        title={t('force_disable_mcp')}
        message={t('force_disable_mcp_message')}
        onConfirm={confirmForceToggle}
        onHide={hideForceToggleConfirm}
        confirmLabel={t('force_disable')}
        severity="warning"
      />
    </BasePage>
  )
}

export default McpPage
