import type { PaginationProps as DashboardPaginationProps } from '../hooks/usePagination'

/** Subset of DataTable pagination state that `fromDataTableState` reads */
export type ApiPaginationProps = {
  currentPage?: number
  rows?: number
  first?: number
  sortOrder?: number | null
  sortField?: string | null
  filters?: Record<string, unknown> | null
  [key: string]: unknown
}

/** Bridges component-library table state to the dashboard pagination params */
export const apiPagination = (
  pagination: Partial<ApiPaginationProps>
): Partial<DashboardPaginationProps> =>
  pagination as Partial<DashboardPaginationProps>
