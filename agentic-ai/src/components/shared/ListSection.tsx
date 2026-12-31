import type { ReactNode } from 'react'
import ListToolbar from './ListToolbar'
import ListNoResults from './ListNoResults'
import ListTable, { type ListTableColumn } from './ListTable'
import type { CardAction } from './BaseCard'
import { filterByQuickSearch } from '../../utils/listViewHelpers'
import type {
  ListQuery,
  ListQueryConfig,
  ListQueryPatch,
  ListTableRow,
} from '../../utils/listQuery.helpers'

export type ListSectionTable<T, R extends ListTableRow> = {
  readonly config: ListQueryConfig
  readonly columns: readonly ListTableColumn<R>[]
  readonly toRow: (item: T) => R
  readonly onRowClick: (row: R) => void
  readonly rowActions?: (row: R) => CardAction[]
  /** Room for at least this many row actions (see `ListTable`). */
  readonly actionSlots?: number
  /** A fixed actions column width (see `ListTable`). */
  readonly actionsWidth?: string
  /** Row action labels next to their icons (see `ListTable`). */
  readonly labelledActions?: boolean
  /** The row's enable switch, first in its actions (see `ListTable`). */
  readonly rowToggle?: (row: R) => ReactNode
}

/** A page's filter panel, applied on top of the quick search. */
export type ListSectionPanel<T> = {
  readonly matches: (item: T) => boolean
  readonly active: boolean
  /** Clears the quick search and the panel in one URL change. */
  readonly onClearAll: () => void
}

type ListSectionProps<T, R extends ListTableRow> = {
  readonly id: string
  readonly items: readonly T[]
  readonly searchValues: (item: T) => readonly unknown[]
  readonly query: ListQuery
  readonly onQueryChange: (patch: ListQueryPatch) => void
  readonly renderCards: (items: readonly T[]) => ReactNode
  readonly emptyState: ReactNode
  readonly canManage: boolean
  readonly table?: ListSectionTable<T, R>
  /** False when the page renders one shared toolbar for several sections. */
  readonly showToolbar?: boolean
  readonly panel?: ListSectionPanel<T>
}

/**
 * One AI list: quick search, the cards/table switch and the matching content.
 * The quick search, and a page's filter panel when it has one, belong to the
 * card view; the table hides them and filters by column instead, with sorting
 * and paging. All of it lives in the page URL, so switching back to cards
 * brings the same search back.
 */
const ListSection = <T, R extends ListTableRow>({
  id,
  items,
  searchValues,
  query,
  onQueryChange,
  renderCards,
  emptyState,
  canManage,
  table,
  showToolbar = true,
  panel,
}: ListSectionProps<T, R>) => {
  const isTable = !!table && query.view === 'table'
  const searched = isTable
    ? items
    : filterByQuickSearch(items, query.search, searchValues)
  const matches = panel ? searched.filter(panel.matches) : searched

  const content = () => {
    if (items.length === 0) {
      return emptyState
    }
    if (matches.length === 0) {
      return panel ? (
        <ListNoResults
          id={id}
          onClear={panel.onClearAll}
          withFilters={panel.active}
        />
      ) : (
        <ListNoResults id={id} onClear={() => onQueryChange({ search: '' })} />
      )
    }
    if (table && isTable) {
      return (
        <ListTable
          id={`${id}-table`}
          rows={matches.map(table.toRow)}
          columns={table.columns}
          config={table.config}
          query={query}
          onQueryChange={onQueryChange}
          onRowClick={table.onRowClick}
          rowActions={table.rowActions}
          actionSlots={table.actionSlots}
          actionsWidth={table.actionsWidth}
          labelledActions={table.labelledActions}
          rowToggle={table.rowToggle}
          canManage={canManage}
        />
      )
    }
    return renderCards(matches)
  }

  return (
    <>
      {showToolbar && (
        <ListToolbar
          id={id}
          search={query.search}
          onSearchChange={(search) => onQueryChange({ search })}
          view={table ? query.view : undefined}
          onViewChange={table ? (view) => onQueryChange({ view }) : undefined}
        />
      )}
      {content()}
    </>
  )
}

export default ListSection
