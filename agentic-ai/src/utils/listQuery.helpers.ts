import { FilterMatchMode } from 'primereact/api'
import type { DataTableFilterMeta } from 'primereact/datatable'

export type ListView = 'cards' | 'table'

export type ListFilterDef =
  | { readonly field: string; readonly kind: 'text' }
  | {
      readonly field: string
      readonly kind: 'option'
      readonly options: readonly string[]
    }

export type ListQueryConfig = {
  readonly filters: readonly ListFilterDef[]
  readonly sortFields: readonly string[]
  /**
   * Prefix of this table's own URL keys (column filters, sort, rows and page) for a second table
   * on the same page: lowercase letters and a dot, such as `tpl.`, so the keys travel to a detail
   * page and back. The view and the quick search stay page-wide.
   */
  readonly keyPrefix?: string
}

export type ListSortOrder = 1 | -1

export type ListQuery = {
  readonly view: ListView
  readonly search: string
  readonly filters: Readonly<Record<string, string>>
  readonly sortField: string | null
  readonly sortOrder: ListSortOrder
  readonly rows: number
  readonly page: number
}

export type ListQueryPatch = Partial<ListQuery>

export type ListTableRow = { readonly id: string }

export type ListTableResult<T> = {
  readonly rows: T[]
  readonly total: number
  readonly page: number
}

export const LIST_ROWS_OPTIONS = [10, 25, 50, 100] as const
export const DEFAULT_LIST_ROWS = 10
export const LIST_STATUS_ACTIVE = 'active'
export const LIST_STATUS_INACTIVE = 'inactive'
export const LIST_STATUS_OPTIONS = [
  LIST_STATUS_ACTIVE,
  LIST_STATUS_INACTIVE,
] as const

const VIEW_KEY = 'view'
const SEARCH_KEY = 'q'
const SORT_KEY = 'sort'
const ROWS_KEY = 'rows'
const PAGE_KEY = 'page'
const FILTER_PREFIX = 'f.'
/**
 * Keys of a page's filter panel (`p.<group>`, repeatable). The page writes them itself;
 * `writeListQuery` keeps them, and they travel with the list keys to a detail page and back.
 */
export const LIST_PANEL_PREFIX = 'p.'
const TABLE_VIEW: ListView = 'table'
const PAGE_RESET_KEYS: readonly (keyof ListQuery)[] = [
  'search',
  'filters',
  'sortField',
  'sortOrder',
  'rows',
]

/**
 * A second table's keys, such as `tpl.sort`, `tpl.rows`, `tpl.page` and `tpl.f.name`. The column
 * filter (`f.`) and panel (`p.`) prefixes are never a table prefix.
 */
const PREFIXED_TABLE_KEY = /^(?![fp]\.)[a-z]+\.(sort|rows|page|f\.[^.]+)$/

type TableKeys = {
  readonly filter: string
  readonly sort: string
  readonly rows: string
  readonly page: string
}

const tableKeys = (prefix = ''): TableKeys => ({
  filter: `${prefix}${FILTER_PREFIX}`,
  sort: `${prefix}${SORT_KEY}`,
  rows: `${prefix}${ROWS_KEY}`,
  page: `${prefix}${PAGE_KEY}`,
})

const MAIN_TABLE_KEYS = tableKeys()

const ownsTableKey = (keys: TableKeys, key: string): boolean =>
  key === keys.sort ||
  key === keys.rows ||
  key === keys.page ||
  key.startsWith(keys.filter)

const isPageKey = (key: string): boolean =>
  key === PAGE_KEY || PREFIXED_TABLE_KEY.exec(key)?.[1] === PAGE_KEY

const isListKey = (key: string): boolean =>
  key === VIEW_KEY ||
  key === SEARCH_KEY ||
  ownsTableKey(MAIN_TABLE_KEYS, key) ||
  PREFIXED_TABLE_KEY.test(key) ||
  key.startsWith(LIST_PANEL_PREFIX)

const parseSearchParams = (search: string): URLSearchParams =>
  new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)

const toSearchString = (params: URLSearchParams): string => {
  const query = params.toString()
  return query ? `?${query}` : ''
}

const hasText = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.trim() !== ''

export const statusOf = (enabled: boolean | undefined): string =>
  enabled === false ? LIST_STATUS_INACTIVE : LIST_STATUS_ACTIVE

const parseRows = (value: string | null): number => {
  const rows = Number(value)
  return LIST_ROWS_OPTIONS.includes(rows as (typeof LIST_ROWS_OPTIONS)[number])
    ? rows
    : DEFAULT_LIST_ROWS
}

const parsePage = (value: string | null): number => {
  const page = Number(value)
  return Number.isInteger(page) && page >= 1 ? page : 1
}

const parseSort = (
  value: string | null,
  config: ListQueryConfig
): { sortField: string | null; sortOrder: ListSortOrder } => {
  const [field, order] = (value ?? '').split(':')
  if (
    !field ||
    !config.sortFields.includes(field) ||
    (order !== 'ASC' && order !== 'DESC')
  ) {
    return { sortField: null, sortOrder: 1 }
  }
  return { sortField: field, sortOrder: order === 'ASC' ? 1 : -1 }
}

const acceptsFilterValue = (def: ListFilterDef, value: string): boolean =>
  def.kind === 'text' || def.options.includes(value)

const sanitizeFilters = (
  filters: Readonly<Record<string, string>>,
  config: ListQueryConfig
): Record<string, string> =>
  config.filters.reduce<Record<string, string>>((acc, def) => {
    const value = filters[def.field]
    if (hasText(value) && acceptsFilterValue(def, value)) {
      acc[def.field] = value
    }
    return acc
  }, {})

export const parseListQuery = (
  search: string,
  config: ListQueryConfig
): ListQuery => {
  const params = parseSearchParams(search)
  const keys = tableKeys(config.keyPrefix)
  const rawFilters = config.filters.reduce<Record<string, string>>(
    (acc, def) => {
      const value = params.get(`${keys.filter}${def.field}`)
      if (value !== null) {
        acc[def.field] = value
      }
      return acc
    },
    {}
  )
  const searchTerm = params.get(SEARCH_KEY)

  return {
    view: params.get(VIEW_KEY) === TABLE_VIEW ? TABLE_VIEW : 'cards',
    search: hasText(searchTerm) ? searchTerm : '',
    filters: sanitizeFilters(rawFilters, config),
    ...parseSort(params.get(keys.sort), config),
    rows: parseRows(params.get(keys.rows)),
    page: parsePage(params.get(keys.page)),
  }
}

/**
 * Writes `patch` over the list state in `search` and returns the new query
 * string. Defaults are left out, unrelated parameters are kept, and a change
 * of search, filters, sort or rows goes back to the first page unless the
 * patch names a page itself. A new search term also sends every other table
 * on the page back to its first page.
 */
export const writeListQuery = (
  search: string,
  config: ListQueryConfig,
  patch: ListQueryPatch
): string => {
  const current = parseListQuery(search, config)
  const resetsPage = PAGE_RESET_KEYS.some((key) => key in patch)
  const next: ListQuery = {
    ...current,
    ...patch,
    page: patch.page ?? (resetsPage ? 1 : current.page),
  }
  const keys = tableKeys(config.keyPrefix)
  const searchChanged =
    patch.search !== undefined && patch.search !== current.search
  const params = parseSearchParams(search)
  Array.from(params.keys())
    .filter(
      (key) =>
        key === VIEW_KEY ||
        key === SEARCH_KEY ||
        ownsTableKey(keys, key) ||
        (searchChanged && isPageKey(key))
    )
    .forEach((key) => params.delete(key))

  if (next.view === TABLE_VIEW) {
    params.set(VIEW_KEY, TABLE_VIEW)
  }
  if (hasText(next.search)) {
    params.set(SEARCH_KEY, next.search)
  }
  Object.entries(sanitizeFilters(next.filters, config)).forEach(
    ([field, value]) => params.set(`${keys.filter}${field}`, value)
  )
  if (next.sortField && config.sortFields.includes(next.sortField)) {
    params.set(
      keys.sort,
      `${next.sortField}:${next.sortOrder === 1 ? 'ASC' : 'DESC'}`
    )
  }
  if (next.rows !== DEFAULT_LIST_ROWS) {
    params.set(keys.rows, String(parseRows(String(next.rows))))
  }
  if (next.page > 1) {
    params.set(keys.page, String(next.page))
  }
  return toSearchString(params)
}

/** Whether two query strings hold the same keys and values, whatever their order. */
export const sameListSearch = (a: string, b: string): boolean => {
  const sorted = (search: string): string => {
    const params = parseSearchParams(search)
    params.sort()
    return params.toString()
  }
  return sorted(a) === sorted(b)
}

/** Only the list keys of `search`, to carry the list state to a detail page and back. */
export const pickListSearch = (search: string): string => {
  const source = parseSearchParams(search)
  const params = new URLSearchParams()
  source.forEach((value, key) => {
    if (isListKey(key)) {
      params.append(key, value)
    }
  })
  return toSearchString(params)
}

export const toDataTableFilters = (
  query: ListQuery,
  config: ListQueryConfig
): DataTableFilterMeta =>
  config.filters.reduce<DataTableFilterMeta>((acc, def) => {
    acc[def.field] = {
      value: query.filters[def.field] ?? null,
      matchMode:
        def.kind === 'text' ? FilterMatchMode.CONTAINS : FilterMatchMode.EQUALS,
    }
    return acc
  }, {})

export const fromDataTableFilters = (
  meta: DataTableFilterMeta,
  config: ListQueryConfig
): Record<string, string> => {
  const values = config.filters.reduce<Record<string, string>>((acc, def) => {
    const entry = meta[def.field]
    const value =
      entry && typeof entry === 'object' && 'value' in entry
        ? entry.value
        : null
    if (value !== null && value !== undefined) {
      acc[def.field] = String(value)
    }
    return acc
  }, {})
  return sanitizeFilters(values, config)
}

const defaultCellText = <T extends ListTableRow>(row: T, field: string) => {
  const value = (row as Record<string, unknown>)[field]
  return value === null || value === undefined ? '' : String(value)
}

/**
 * Filters, sorts and pages table rows the way the URL says. Rows keep their
 * incoming order when no sort is set. A page past the end shows the last page.
 */
export const applyListTableQuery = <T extends ListTableRow>(
  rows: readonly T[],
  query: ListQuery,
  config: ListQueryConfig,
  cellText: (row: T, field: string) => string = defaultCellText
): ListTableResult<T> => {
  const activeFilters = config.filters.filter((def) =>
    hasText(query.filters[def.field])
  )
  const filtered = rows.filter((row) =>
    activeFilters.every((def) => {
      const expected = query.filters[def.field].trim().toLowerCase()
      const actual = cellText(row, def.field).toLowerCase()
      return def.kind === 'text'
        ? actual.includes(expected)
        : actual === expected
    })
  )

  const { sortField, sortOrder } = query
  const sorted =
    sortField && config.sortFields.includes(sortField)
      ? [...filtered].sort(
          (a, b) =>
            sortOrder *
            cellText(a, sortField)
              .toLowerCase()
              .localeCompare(cellText(b, sortField).toLowerCase())
        )
      : filtered

  const total = sorted.length
  const lastPage = Math.max(1, Math.ceil(total / query.rows))
  const page = Math.min(query.page, lastPage)
  const start = (page - 1) * query.rows
  return {
    rows: sorted.slice(start, start + query.rows),
    total,
    page,
  }
}
