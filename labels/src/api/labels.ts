import { getApiClient } from '@emporix/api-calls/next'
import { toLabelsQueryParams } from '../helpers/labels.helpers'
import type { PaginatedResponse, PaginationProps } from '../hooks/usePagination'
import type { Label } from '../models/Label.model'

/**
 * Lists labels for the table. A local call, not `listLabelsCall` from
 * `@emporix/api-calls/next`: that call has no Accept-Language option, and
 * `language` must override the client's `Accept-Language: *`, with which the
 * service sorts names by byte value (uppercase before lowercase). The root
 * `fetchLabels` it replaced sent the filters as raw query params, which the
 * label service ignores; they go in `q` (`toLabelsQueryParams`).
 */
export const fetchLabelsPage = async (
  pagination: Partial<PaginationProps>,
  language: string
): Promise<PaginatedResponse<Label>> => {
  const { data, headers } = await getApiClient().get<Label[]>('label/labels', {
    params: toLabelsQueryParams(pagination),
    headers: { 'x-total-count': true, 'Accept-Language': language },
  })
  return { values: data, totalRecords: Number(headers['x-total-count'] ?? 0) }
}
