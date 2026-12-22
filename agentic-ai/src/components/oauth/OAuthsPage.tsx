import React, { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import OAuthCard from './OAuthCard'
import { BasePage } from '../shared/BasePage'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import ListSection from '../shared/ListSection'
import StatusSwitch from '../shared/StatusSwitch'
import ListStatus from '../shared/ListStatus'
import { buildListColumns } from '../shared/listColumns'
import type { CardAction } from '../shared/BaseCard'
import { useCanManageAi } from '../../hooks/useCanManageAi'
import { useListQuery } from '../../hooks/useListQuery'
import {
  OAUTH_LIST_CONFIG,
  oauthSearchValues,
  toOAuthListRow,
  type OAuthListRow,
} from '../../utils/aiListConfigs'
import { OAuth } from '../../types/OAuth'
import { useOAuths } from '../../hooks/useOAuths'

const OAuthsPage: React.FC = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const canManage = useCanManageAi()
  const { query, updateQuery, listSearch } = useListQuery(OAUTH_LIST_CONFIG)
  const {
    oauths,
    loading,
    error,
    removeOAuth,
    toggleOAuthActive,
    deleteConfirmVisible,
    hideDeleteConfirm,
    confirmDelete,
    forceDeleteConfirmVisible,
    hideForceDeleteConfirm,
    confirmForceDelete,
    forceToggleConfirmVisible,
    hideForceToggleConfirm,
    confirmForceToggle,
  } = useOAuths()

  const handleConfigure = useCallback(
    (oauth: OAuth) => {
      void navigate({ pathname: `/oauth/${oauth.id}/edit`, search: listSearch })
    },
    [listSearch, navigate]
  )

  const handleAddNewOAuth = useCallback(() => {
    void navigate({ pathname: '/oauth/add', search: listSearch })
  }, [listSearch, navigate])

  const rowActions = ({ entity: oauth }: OAuthListRow): CardAction[] => [
    {
      icon: 'pi pi-cog',
      label: t('configure'),
      onClick: () => handleConfigure(oauth),
      className: 'configure-button',
    },
    {
      icon: 'pi pi-trash',
      label: t('remove'),
      onClick: () => removeOAuth(oauth.id),
      disabled: oauth.enabled !== false,
      title:
        oauth.enabled !== false
          ? t('cannot_delete_active_oauth')
          : t('remove_oauth'),
      className: 'remove-button',
      requiresManage: true,
    },
  ]

  const columns = buildListColumns<OAuthListRow>(t, {
    middle: [
      {
        field: 'url',
        header: t('url'),
        filterPlaceholder: t('list_filter_by_url'),
      },
      {
        field: 'clientId',
        header: t('oauth_client_id'),
        filterPlaceholder: t('list_filter_by_client_id'),
      },
    ],
    status: (row) => (
      <ListStatus
        testId={`oauths-status-${row.id}`}
        enabled={row.status === 'active'}
      />
    ),
  })

  const rowToggle = (row: OAuthListRow) => (
    <StatusSwitch
      testId={`oauths-toggle-${row.id}`}
      className="ai-list-row-switch"
      showLabel={false}
      enabled={row.status === 'active'}
      canManage={canManage}
      onToggle={(enabled) => toggleOAuthActive(row.id, enabled)}
    />
  )

  return (
    <BasePage
      loading={loading}
      error={error}
      title={t('oauths')}
      addButtonLabel={t('add_new_oauth')}
      onAdd={handleAddNewOAuth}
      addDisabledTitle={
        canManage ? undefined : t('read_only_manage_scope_required')
      }
      deleteConfirmVisible={deleteConfirmVisible}
      deleteConfirmTitle={t('delete_oauth')}
      deleteConfirmMessage={t('delete_oauth_confirmation')}
      onDeleteConfirm={confirmDelete}
      onDeleteCancel={hideDeleteConfirm}
      className="oauths"
    >
      <ListSection
        id="oauths"
        items={oauths}
        searchValues={oauthSearchValues}
        query={query}
        onQueryChange={updateQuery}
        canManage={canManage}
        emptyState={
          <div className="oauths-empty-state">
            <p>{t('no_oauths')}</p>
          </div>
        }
        renderCards={(visibleOAuths) => (
          <div className="agents-grid">
            {visibleOAuths.map((oauth) => (
              <OAuthCard
                key={oauth.id}
                oauth={oauth}
                onToggleActive={toggleOAuthActive}
                onConfigure={handleConfigure}
                onRemove={removeOAuth}
                canManage={canManage}
              />
            ))}
          </div>
        )}
        table={{
          config: OAUTH_LIST_CONFIG,
          columns,
          toRow: toOAuthListRow,
          onRowClick: (row) => handleConfigure(row.entity),
          rowActions,
          rowToggle,
        }}
      />

      <ConfirmDialog
        visible={forceDeleteConfirmVisible}
        title={t('force_delete_oauth')}
        message={t('force_delete_oauth_message')}
        onConfirm={confirmForceDelete}
        onHide={hideForceDeleteConfirm}
        confirmLabel={t('force_delete')}
        severity="warning"
      />

      <ConfirmDialog
        visible={forceToggleConfirmVisible}
        title={t('force_disable_oauth')}
        message={t('force_disable_oauth_message')}
        onConfirm={confirmForceToggle}
        onHide={hideForceToggleConfirm}
        confirmLabel={t('force_disable')}
        severity="warning"
      />
    </BasePage>
  )
}

export default OAuthsPage
