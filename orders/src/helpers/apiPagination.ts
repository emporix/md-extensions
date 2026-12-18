import type { PaginationProps as DashboardPaginationProps } from '../hooks/usePagination'

/** Subset of DataTable pagination state used by @emporix/api-calls query builders */
export type ApiPaginationProps = {
  currentPage?: number
  rows?: number
  first?: number
  sortOrder?: number | null
  sortField?: string | null
  filters?: Record<string, unknown> | null
  [key: string]: unknown
}

export const apiPagination = (
  pagination: Partial<ApiPaginationProps>
): Partial<DashboardPaginationProps> =>
  pagination as Partial<DashboardPaginationProps>
