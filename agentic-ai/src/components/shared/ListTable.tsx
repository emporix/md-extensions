import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DataTable,
  type DataTableFilterMeta,
  type DataTablePFSEvent,
} from 'primereact/datatable'
import {
  Column,
  type ColumnFilterElementTemplateOptions,
} from 'primereact/column'
import { Dropdown } from 'primereact/dropdown'
import {
  LIST_ROWS_OPTIONS,
  applyListTableQuery,
  fromDataTableFilters,
  toDataTableFilters,
  type ListFilterDef,
  type ListQuery,
  type ListQueryConfig,
  type ListQueryPatch,
  type ListTableRow,
} from '../../utils/listQuery.helpers'
import {
  actionsColumnWidth,
  missingActionsWidth,
} from '../../utils/listViewHelpers'
import type { CardAction } from './BaseCard'

export type ListTableColumn<R> = {
  readonly field: string
  readonly header: string
  readonly body?: (row: R) => ReactNode
  readonly filterPlaceholder?: string
  /** Label of an option filter value; the raw value without it. */
  readonly optionLabel?: (value: string) => string
  readonly className?: string
  /** Fixed width (the tables use a fixed layout); columns without one share the rest. */
  readonly width?: string
}

type ListTableProps<R extends ListTableRow> = {
  readonly id: string
  readonly rows: readonly R[]
  readonly columns: readonly ListTableColumn<R>[]
  readonly config: ListQueryConfig
  readonly query: ListQuery
  readonly onQueryChange: (patch: ListQueryPatch) => void
  readonly onRowClick: (row: R) => void
  readonly rowActions?: (row: R) => CardAction[]
  readonly canManage: boolean
  /** Room for at least this many actions, so tables stacked on one page line up. */
  readonly actionSlots?: number
  /** A fixed actions column width instead of the one sized for the icons (`actionSlots`). */
  readonly actionsWidth?: string
  /** Show each row action's label next to its icon, as on the cards. */
  readonly labelledActions?: boolean
  /**
   * The row's enable switch, shown first in its actions. Rows with fewer actions keep empty slots,
   * so the switches line up in one column.
   */
  readonly rowToggle?: (row: R) => ReactNode
}

const findFilter = (
  config: ListQueryConfig,
  field: string
): ListFilterDef | undefined =>
  config.filters.find((def) => def.field === field)

const ListTable = <R extends ListTableRow>({
  id,
  rows,
  columns,
  config,
  query,
  onQueryChange,
  onRowClick,
  rowActions,
  canManage,
  actionSlots = 0,
  actionsWidth,
  labelledActions = false,
  rowToggle,
}: ListTableProps<R>) => {
  const { t } = useTranslation()
  const result = applyListTableQuery(rows, query, config)
  const readOnlyTitle = t('read_only_manage_scope_required')
  const actionCount = rowActions
    ? Math.max(actionSlots, ...rows.map((row) => rowActions(row).length))
    : 0
  const hasActions = !!rowActions || !!rowToggle

  const optionFilterElement =
    (
      def: Extract<ListFilterDef, { kind: 'option' }>,
      column: ListTableColumn<R>
    ) =>
    (options: ColumnFilterElementTemplateOptions) => (
      <Dropdown
        value={options.value}
        options={def.options.map((value) => ({
          value,
          label: column.optionLabel?.(value) ?? value,
        }))}
        optionLabel="label"
        optionValue="value"
        onChange={(event) => options.filterApplyCallback(event.value)}
        placeholder={column.filterPlaceholder ?? t('list_select_type')}
        className="p-column-filter"
        data-testid={`${id}-filter-${def.field}`}
        showClear
      />
    )

  const renderActions = (row: R) => {
    const actions = rowActions?.(row) ?? []
    const spacer = rowToggle
      ? missingActionsWidth(actionCount - actions.length)
      : null
    return (
      <div className="ai-list-row-actions">
        {rowToggle?.(row)}
        {spacer && (
          <span
            className="ai-list-action-spacer"
            style={{ width: spacer }}
            aria-hidden="true"
          />
        )}
        {actions.map((action) => {
          const blocked = !!action.requiresManage && !canManage
          return (
            <button
              key={action.className ?? action.label}
              type="button"
              className={`text-button ${action.className ?? ''}`}
              data-testid={`${id}-row-${action.className ?? 'action'}-${row.id}`}
              onClick={(event) => {
                event.stopPropagation()
                action.onClick(event)
              }}
              disabled={action.disabled || blocked}
              title={blocked ? readOnlyTitle : (action.title ?? action.label)}
              aria-label={action.label}
            >
              {action.icon && <i className={action.icon} aria-hidden />}
              {labelledActions && action.label}
            </button>
          )
        })}
      </div>
    )
  }

  const handleSort = (event: DataTablePFSEvent) => {
    onQueryChange({
      sortField: event.sortField || null,
      sortOrder: event.sortOrder === -1 ? -1 : 1,
    })
  }

  const handlePage = (event: DataTablePFSEvent) => {
    if (event.rows !== query.rows) {
      onQueryChange({ rows: event.rows })
      return
    }
    onQueryChange({ page: Math.floor(event.first / event.rows) + 1 })
  }

  const handleFilter = (event: DataTablePFSEvent) => {
    onQueryChange({
      filters: fromDataTableFilters(
        event.filters as DataTableFilterMeta,
        config
      ),
    })
  }

  return (
    <div className="logs-table-container ai-list-table-container">
      <DataTable
        id={id}
        value={result.rows}
        dataKey="id"
        className="logs-datatable ai-list-datatable responsive-datatable"
        size="small"
        stripedRows
        responsiveLayout="scroll"
        emptyMessage={t('list_table_empty')}
        onRowClick={(event) => onRowClick(event.data as R)}
        lazy
        sortMode="single"
        removableSort
        sortField={query.sortField ?? undefined}
        sortOrder={query.sortField ? query.sortOrder : undefined}
        onSort={handleSort}
        filters={toDataTableFilters(query, config)}
        onFilter={handleFilter}
        filterDisplay="row"
        paginator
        first={(result.page - 1) * query.rows}
        rows={query.rows}
        totalRecords={result.total}
        rowsPerPageOptions={[...LIST_ROWS_OPTIONS]}
        onPage={handlePage}
      >
        {columns.map((column) => {
          const def = findFilter(config, column.field)
          return (
            <Column
              key={column.field}
              field={column.field}
              header={column.header}
              body={column.body}
              className={column.className}
              headerStyle={column.width ? { width: column.width } : undefined}
              sortable={config.sortFields.includes(column.field)}
              filter={!!def}
              filterPlaceholder={column.filterPlaceholder}
              filterElement={
                def?.kind === 'option'
                  ? optionFilterElement(def, column)
                  : undefined
              }
              showFilterMenu={false}
              showClearButton={false}
            />
          )
        })}
        {hasActions && (
          <Column
            key="actions"
            header={t('list_column_actions')}
            body={renderActions}
            className="ai-list-col-actions"
            headerStyle={{
              width:
                actionsWidth ?? actionsColumnWidth(actionCount, !!rowToggle),
            }}
          />
        )}
      </DataTable>
    </div>
  )
}

export default ListTable
