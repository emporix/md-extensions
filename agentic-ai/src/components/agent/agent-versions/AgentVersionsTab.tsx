import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FilterMatchMode } from 'primereact/api'
import { Button } from 'primereact/button'
import { Column } from 'primereact/column'
import {
  DataTable,
  DataTableFilterMeta,
  DataTablePFSEvent,
} from 'primereact/datatable'
import { InputTextarea } from 'primereact/inputtextarea'
import { Message } from 'primereact/message'
import { ProgressSpinner } from 'primereact/progressspinner'
import { AgentVersionDiffDialog } from './AgentVersionDiffDialog'
import { ConfirmDialog } from '../../shared/ConfirmDialog'
import DateFilterTemplate from '../../shared/DateFilterTemplate'
import { useAppState } from '../../../contexts/AppStateContext'
import { useToast } from '../../../contexts/ToastContext'
import {
  getAgentWithVersions,
  upsertCustomAgent,
} from '../../../services/agentService'
import {
  formatApiError,
  getEntityLoadErrorMessage,
} from '../../../utils/errorHelpers'
import { formatTimestamp } from '../../../utils/formatHelpers'
import {
  buildAgentVersionRows,
  buildRollbackAgent,
  formatVersionAuthor,
  type AgentVersionRow,
} from '../../../utils/agentVersionHelpers'
import type { AgentWithVersions } from '../../../types/Agent'

type AgentVersionsTabProps = {
  readonly agentId: string
  readonly onRolledBack?: () => void
  /** False keeps rollback disabled: it needs `ai.agent_manage`. */
  readonly canManage?: boolean
}

type VersionTableRow = AgentVersionRow & {
  readonly authorLabel: string
  readonly noteLabel: string
  readonly modifiedAtDate: Date | null
}

const toFilterDate = (modifiedAt: string | undefined): Date | null => {
  if (!modifiedAt) {
    return null
  }

  const date = new Date(modifiedAt)
  return Number.isNaN(date.getTime()) ? null : date
}

const AgentVersionsTab = ({
  agentId,
  onRolledBack,
  canManage = true,
}: AgentVersionsTabProps) => {
  const { t } = useTranslation()
  const appState = useAppState()
  const { showSuccess, showError } = useToast()
  const [agent, setAgent] = useState<AgentWithVersions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [compareRow, setCompareRow] = useState<AgentVersionRow | null>(null)
  const [rollbackRow, setRollbackRow] = useState<AgentVersionRow | null>(null)
  const [rollbackNote, setRollbackNote] = useState('')
  const [rollingBack, setRollingBack] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)
  const rollingBackRef = useRef(false)
  const [sortField, setSortField] = useState('version')
  const [sortOrder, setSortOrder] = useState<1 | -1>(-1)
  const [filters, setFilters] = useState<DataTableFilterMeta>({
    version: { value: null, matchMode: FilterMatchMode.CONTAINS },
    modifiedAtDate: { value: null, matchMode: FilterMatchMode.DATE_IS },
    authorLabel: { value: null, matchMode: FilterMatchMode.CONTAINS },
    noteLabel: { value: null, matchMode: FilterMatchMode.CONTAINS },
  })

  useEffect(() => {
    if (!agentId.trim()) {
      setAgent(null)
      setError(null)
      setLoading(false)
      return
    }

    let cancelled = false

    ;(async () => {
      setLoading(true)
      setError(null)
      setCompareRow(null)
      try {
        const fetched = await getAgentWithVersions(appState, agentId)
        if (!cancelled) {
          setAgent(fetched)
        }
      } catch (err) {
        console.error(err)
        if (!cancelled) {
          setAgent(null)
          setError(
            getEntityLoadErrorMessage(
              err,
              {
                notFoundKey: 'agent_not_found',
                errorKey: 'error_loading_agent_versions',
              },
              t
            )
          )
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
  }, [agentId, appState, t, reloadToken])

  const rows = useMemo(() => {
    const versions = agent ? buildAgentVersionRows(agent) : []
    return versions.map((row) => ({
      ...row,
      authorLabel:
        row.modifiedBy?.type === 'EXTERNAL'
          ? t('agent_version_type_external')
          : formatVersionAuthor(row.modifiedBy, t('agent_version_system')) ||
            t('not_available'),
      noteLabel: row.changeNote?.trim() || t('not_available'),
      modifiedAtDate: toFilterDate(row.modifiedAt),
    }))
  }, [agent, t])

  const currentRow = useMemo(
    () => rows.find((row) => row.isCurrent) ?? null,
    [rows]
  )

  const handleFilterChange = useCallback((event: DataTablePFSEvent) => {
    setFilters(event.filters as DataTableFilterMeta)
  }, [])

  const handleSort = useCallback((event: DataTablePFSEvent) => {
    setSortField(event.sortField)
    setSortOrder(event.sortOrder as 1 | -1)
  }, [])

  const handleConfirmRollback = useCallback(async () => {
    if (
      rollingBackRef.current ||
      !rollbackRow ||
      !agent ||
      rollbackRow.isCurrent
    ) {
      return
    }

    const trimmedNote = rollbackNote.trim()
    const changeNote =
      trimmedNote ||
      t('agent_version_rollback_change_note', {
        version: rollbackRow.version,
      })
    const payload = buildRollbackAgent(agent, rollbackRow, changeNote)
    if (!payload) {
      showError(t('agent_version_rollback_missing_config'))
      return
    }

    rollingBackRef.current = true
    setRollingBack(true)
    try {
      await upsertCustomAgent(appState, payload)
      showSuccess(
        t('agent_version_rollback_success', { version: rollbackRow.version })
      )
      setRollbackRow(null)
      setRollbackNote('')
      setReloadToken((token) => token + 1)
      onRolledBack?.()
    } catch (err) {
      console.error(err)
      showError(
        formatApiError(
          err,
          t('agent_version_rollback_error', {
            version: rollbackRow.version,
          })
        )
      )
    } finally {
      rollingBackRef.current = false
      setRollingBack(false)
    }
  }, [
    agent,
    appState,
    onRolledBack,
    rollbackNote,
    rollbackRow,
    showError,
    showSuccess,
    t,
  ])

  const versionBody = (row: VersionTableRow) => <span>{row.version}</span>

  const dateBody = (row: VersionTableRow) =>
    formatTimestamp(row.modifiedAt) || t('not_available')

  const authorBody = (row: VersionTableRow) => (
    <span className="agent-version-author" title={row.authorLabel}>
      {row.authorLabel}
    </span>
  )

  const noteBody = (row: VersionTableRow) => (
    <span title={row.noteLabel || undefined}>{row.noteLabel}</span>
  )

  const actionBody = (row: VersionTableRow) => {
    if (row.isCurrent) {
      return (
        <span className="base-badge badge-success agent-version-current-badge">
          {t('agent_version_current')}
        </span>
      )
    }

    return (
      <div className="agent-version-actions">
        <Button
          type="button"
          icon="pi pi-arrow-right-arrow-left"
          className="p-button-text p-button-rounded p-button-sm agent-version-action"
          aria-label={t('agent_version_compare')}
          title={t('agent_version_compare')}
          disabled={rollingBack}
          onClick={() => setCompareRow(row)}
        />
        <Button
          type="button"
          icon="pi pi-replay"
          className="p-button-text p-button-rounded p-button-sm agent-version-action"
          aria-label={t('agent_version_rollback')}
          title={
            canManage
              ? t('agent_version_rollback')
              : t('read_only_manage_scope_required')
          }
          disabled={rollingBack || !canManage}
          onClick={() => {
            setRollbackNote('')
            setRollbackRow(row)
          }}
        />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="unified-logs-section">
        <div className="logs-loading loading-state">
          <ProgressSpinner />
          <span className="icon-with-text">{t('loading_agent_versions')}</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="unified-logs-section">
        <Message severity="error" text={error} />
      </div>
    )
  }

  return (
    <div className="unified-logs-section">
      <div className="unified-logs-table">
        <DataTable
          value={rows}
          dataKey="id"
          className="logs-datatable agent-versions-datatable responsive-datatable"
          size="small"
          stripedRows
          responsiveLayout="scroll"
          emptyMessage={t('no_agent_versions_found')}
          sortMode="single"
          sortField={sortField}
          sortOrder={sortOrder}
          onSort={handleSort}
          filters={filters}
          onFilter={handleFilterChange}
          filterDisplay="row"
          paginator={rows.length > 0}
          rows={10}
          rowsPerPageOptions={[10, 25, 50, 100]}
          paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
          currentPageReportTemplate={t('global.pagination')}
        >
          <Column
            field="version"
            header={t('agent_version_column')}
            body={versionBody}
            className="col-version"
            sortable
            filter
            filterPlaceholder={t('filter_by_version')}
            showFilterMenu={false}
            showClearButton={false}
          />
          <Column
            field="authorLabel"
            header={t('agent_version_author')}
            body={authorBody}
            className="col-version-author"
            sortable
            filter
            filterPlaceholder={t('filter_by_author')}
            showFilterMenu={false}
            showClearButton={false}
          />
          <Column
            field="modifiedAt"
            filterField="modifiedAtDate"
            dataType="date"
            header={t('agent_version_date')}
            body={dateBody}
            className="col-version-date"
            sortable
            filter
            filterElement={(options) => (
              <DateFilterTemplate options={options} />
            )}
            showFilterMenu={false}
            showClearButton={false}
          />
          <Column
            field="noteLabel"
            header={t('agent_version_change_note')}
            body={noteBody}
            className="col-version-change-note"
            sortable
            filter
            filterPlaceholder={t('filter_by_change_note')}
            showFilterMenu={false}
            showClearButton={false}
          />
          <Column
            header={t('agent_version_actions')}
            body={actionBody}
            className="col-version-actions"
          />
        </DataTable>
      </div>
      <AgentVersionDiffDialog
        selected={compareRow}
        current={currentRow}
        onHide={() => setCompareRow(null)}
      />
      <ConfirmDialog
        visible={rollbackRow !== null}
        title={t('agent_version_rollback_title', {
          version: rollbackRow?.version ?? '',
        })}
        message={t('agent_version_rollback_message', {
          version: rollbackRow?.version ?? '',
        })}
        confirmLabel={t('agent_version_rollback_confirm')}
        cancelLabel={t('cancel')}
        severity="primary"
        onConfirm={() => {
          void handleConfirmRollback()
        }}
        onHide={() => {
          if (!rollingBack) {
            setRollbackRow(null)
            setRollbackNote('')
          }
        }}
      >
        <div className="confirm-dialog-change-note">
          <InputTextarea
            id="agent-version-rollback-change-note"
            value={rollbackNote}
            onChange={(event) => setRollbackNote(event.target.value)}
            placeholder={t('agent_change_note_placeholder')}
            aria-label={t('agent_change_note_label')}
            rows={3}
            disabled={rollingBack}
            autoResize
          />
        </div>
      </ConfirmDialog>
    </div>
  )
}

export { AgentVersionsTab }
