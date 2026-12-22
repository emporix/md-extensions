import type { ReactNode } from 'react'
import type { TFunction } from 'i18next'
import type { ListTableColumn } from './ListTable'

/**
 * The status column holds the read-only status (dot and label, `ListStatus`) and the status filter;
 * wide enough for the empty filter's placeholder in English and German ("Status auswählen"). The
 * switch that changes the status sits in the row actions.
 */
export const STATUS_COLUMN_WIDTH = '14rem'

type ListColumnsOptions<R> = {
  /** Whether the list has a name, shown right after the ID. */
  readonly name?: boolean
  /** The list's own columns, between the name and the status. */
  readonly middle?: readonly ListTableColumn<R>[]
  /** The status cell; without it the table has no status column. */
  readonly status?: (row: R) => ReactNode
}

/** Table columns in the order every AI list uses: ID, name, the list's own columns, then a narrow status. */
export const buildListColumns = <R>(
  t: TFunction,
  { name = false, middle = [], status }: ListColumnsOptions<R>
): ListTableColumn<R>[] => {
  const columns: ListTableColumn<R>[] = [
    {
      field: 'id',
      header: t('list_column_id'),
      filterPlaceholder: t('list_filter_by_id'),
    },
  ]
  if (name) {
    columns.push({
      field: 'name',
      header: t('name'),
      filterPlaceholder: t('list_filter_by_name'),
    })
  }
  columns.push(...middle)
  if (status) {
    columns.push({
      field: 'status',
      header: t('status'),
      width: STATUS_COLUMN_WIDTH,
      body: status,
      optionLabel: (value) => t(value),
      filterPlaceholder: t('select_status'),
    })
  }
  return columns
}
