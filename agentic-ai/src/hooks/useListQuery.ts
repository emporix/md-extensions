import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router'
import {
  parseListQuery,
  pickListSearch,
  sameListSearch,
  writeListQuery,
  type ListQuery,
  type ListQueryConfig,
  type ListQueryPatch,
} from '../utils/listQuery.helpers'

export type ListQueryState = {
  readonly query: ListQuery
  readonly updateQuery: (patch: ListQueryPatch) => void
  /** The list keys of the current URL, to carry to a detail page and back. */
  readonly listSearch: string
}

/**
 * The list page's URL is the single source of truth for view, search,
 * column filters, sort, rows and page. Changes replace the history entry.
 */
export const useListQuery = (config: ListQueryConfig): ListQueryState => {
  const location = useLocation()
  const navigate = useNavigate()

  const query = useMemo(
    () => parseListQuery(location.search, config),
    [location.search, config]
  )

  const updateQuery = useCallback(
    (patch: ListQueryPatch) => {
      const nextSearch = writeListQuery(location.search, config, patch)
      // A second table on the page writes its keys after the first one's: an unchanged state
      // can come back in another key order, and that is no change.
      if (sameListSearch(nextSearch, location.search)) {
        return
      }
      void navigate(
        { pathname: location.pathname, search: nextSearch },
        { replace: true }
      )
    },
    [config, location.pathname, location.search, navigate]
  )

  const listSearch = useMemo(
    () => pickListSearch(location.search),
    [location.search]
  )

  return { query, updateQuery, listSearch }
}

/** Search to use on a detail page's way back to its list. */
export const useListReturnSearch = (): string => {
  const location = useLocation()
  return useMemo(() => pickListSearch(location.search), [location.search])
}
