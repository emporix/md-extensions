import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router'
import {
  clearAgentSearchAndFilters,
  parseAgentListFilters,
  writeAgentListFilters,
  type AgentListFilters,
} from '../utils/agentListFilters'
import { AGENTS_LIST_CONFIG } from '../utils/aiListConfigs'

export type AgentListFiltersState = {
  readonly filters: AgentListFilters
  readonly setFilters: (next: AgentListFilters) => void
  /** Clears the quick search and the panel together. */
  readonly clearSearchAndFilters: () => void
}

/** The AI Agents filter panel, kept in the page URL next to the list keys. */
export const useAgentListFilters = (): AgentListFiltersState => {
  const location = useLocation()
  const navigate = useNavigate()

  const filters = useMemo(
    () => parseAgentListFilters(location.search),
    [location.search]
  )

  const replaceSearch = useCallback(
    (nextSearch: string) => {
      if (nextSearch === (location.search || '')) {
        return
      }
      void navigate(
        { pathname: location.pathname, search: nextSearch },
        { replace: true }
      )
    },
    [location.pathname, location.search, navigate]
  )

  const setFilters = useCallback(
    (next: AgentListFilters) =>
      replaceSearch(writeAgentListFilters(location.search, next)),
    [location.search, replaceSearch]
  )

  const clearSearchAndFilters = useCallback(
    () =>
      replaceSearch(
        clearAgentSearchAndFilters(location.search, AGENTS_LIST_CONFIG)
      ),
    [location.search, replaceSearch]
  )

  return { filters, setFilters, clearSearchAndFilters }
}
