import React, { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import TokenCard from './TokenCard'
import { BasePage } from '../shared/BasePage'
import { ConfirmDialog } from '../shared/ConfirmDialog'
import ListSection from '../shared/ListSection'
import type { ListTableColumn } from '../shared/ListTable'
import type { CardAction } from '../shared/BaseCard'
import { useCanManageAi } from '../../hooks/useCanManageAi'
import { useListQuery } from '../../hooks/useListQuery'
import {
  TOKENS_LIST_CONFIG,
  toTokenListRow,
  tokenSearchValues,
  type TokenListRow,
} from '../../utils/aiListConfigs'
import { Token } from '../../types/Token'
import { useTokens } from '../../hooks/useTokens'

const TokensPage: React.FC = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const canManage = useCanManageAi()
  const { query, updateQuery, listSearch } = useListQuery(TOKENS_LIST_CONFIG)
  const {
    tokens,
    loading,
    error,
    removeToken,
    deleteConfirmVisible,
    hideDeleteConfirm,
    confirmDelete,
    forceDeleteConfirmVisible,
    hideForceDeleteConfirm,
    confirmForceDelete,
  } = useTokens()

  const handleConfigure = useCallback(
    (token: Token) => {
      void navigate({
        pathname: `/tokens/${token.id}/edit`,
        search: listSearch,
      })
    },
    [listSearch, navigate]
  )

  const handleAddNewToken = useCallback(() => {
    void navigate({ pathname: '/tokens/add', search: listSearch })
  }, [listSearch, navigate])

  const rowActions = ({ entity: token }: TokenListRow): CardAction[] => [
    {
      icon: 'pi pi-cog',
      label: t('configure'),
      onClick: () => handleConfigure(token),
      className: 'configure-button',
    },
    {
      icon: 'pi pi-trash',
      label: t('remove'),
      onClick: () => removeToken(token.id),
      title: t('remove_token'),
      className: 'remove-button',
      requiresManage: true,
    },
  ]

  const columns: ListTableColumn<TokenListRow>[] = [
    {
      field: 'id',
      header: t('list_column_id'),
      filterPlaceholder: t('list_filter_by_id'),
    },
    {
      field: 'name',
      header: t('name'),
      filterPlaceholder: t('list_filter_by_name'),
    },
  ]

  return (
    <BasePage
      loading={loading}
      error={error}
      title={t('tokens')}
      addButtonLabel={t('add_new_token')}
      onAdd={handleAddNewToken}
      addDisabledTitle={
        canManage ? undefined : t('read_only_manage_scope_required')
      }
      deleteConfirmVisible={deleteConfirmVisible}
      deleteConfirmTitle={t('delete_token')}
      deleteConfirmMessage={t('delete_token_confirmation')}
      onDeleteConfirm={confirmDelete}
      onDeleteCancel={hideDeleteConfirm}
      className="tokens"
    >
      <ListSection
        id="tokens"
        items={tokens}
        searchValues={tokenSearchValues}
        query={query}
        onQueryChange={updateQuery}
        canManage={canManage}
        emptyState={
          <div className="tokens-empty-state">
            <p>{t('no_tokens')}</p>
          </div>
        }
        renderCards={(visibleTokens) => (
          <div className="agents-grid">
            {visibleTokens.map((token) => (
              <TokenCard
                key={token.id}
                token={token}
                onConfigure={handleConfigure}
                onRemove={removeToken}
                canManage={canManage}
              />
            ))}
          </div>
        )}
        table={{
          config: TOKENS_LIST_CONFIG,
          columns,
          toRow: toTokenListRow,
          onRowClick: (row) => handleConfigure(row.entity),
          rowActions,
        }}
      />

      <ConfirmDialog
        visible={forceDeleteConfirmVisible}
        title={t('force_delete_token')}
        message={t('force_delete_token_message')}
        onConfirm={confirmForceDelete}
        onHide={hideForceDeleteConfirm}
        confirmLabel={t('force_delete')}
        severity="warning"
      />
    </BasePage>
  )
}

export default TokensPage
