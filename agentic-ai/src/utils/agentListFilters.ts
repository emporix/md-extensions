import {
  LIST_PANEL_PREFIX,
  LIST_STATUS_OPTIONS,
  statusOf,
  writeListQuery,
  type ListQueryConfig,
} from './listQuery.helpers'

const TAG_KEY = `${LIST_PANEL_PREFIX}tag`
const STATUS_KEY = `${LIST_PANEL_PREFIX}status`
const TEMPLATES_KEY = `${LIST_PANEL_PREFIX}templates`
const TEMPLATES_HIDDEN = 'hidden'
const PAGE_KEY = 'page'

/** The filter panel of the AI Agents page. */
export type AgentListFilters = {
  /** Selected tags; an agent matches when it has any of them. Empty: no tag filter. */
  readonly tags: readonly string[]
  /** Selected statuses (`active`, `inactive`); empty: no status filter. */
  readonly statuses: readonly string[]
  /** Whether the Predefined Agents section is shown. */
  readonly showTemplates: boolean
}

export const NO_AGENT_LIST_FILTERS: AgentListFilters = {
  tags: [],
  statuses: [],
  showTemplates: true,
}

type FilterableAgent = {
  readonly enabled?: boolean
  readonly tags?: readonly string[]
}

const sameTag = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase()

/** Non-blank values, each once (case-insensitive), in their first spelling. */
const uniqueTags = (tags: readonly string[]): string[] =>
  tags.reduce<string[]>((acc, tag) => {
    const value = tag.trim()
    if (value && !acc.some((seen) => sameTag(seen, value))) {
      acc.push(value)
    }
    return acc
  }, [])

const toParams = (search: string): URLSearchParams =>
  new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)

export const parseAgentListFilters = (search: string): AgentListFilters => {
  const params = toParams(search)
  const statuses = params.getAll(STATUS_KEY)
  return {
    tags: uniqueTags(params.getAll(TAG_KEY)),
    statuses: LIST_STATUS_OPTIONS.filter((status) => statuses.includes(status)),
    showTemplates: params.get(TEMPLATES_KEY) !== TEMPLATES_HIDDEN,
  }
}

/**
 * Writes the panel into the URL search and goes back to the first table page.
 * Other keys are kept; defaults are left out.
 */
export const writeAgentListFilters = (
  search: string,
  next: AgentListFilters
): string => {
  const params = toParams(search)
  ;[TAG_KEY, STATUS_KEY, TEMPLATES_KEY, PAGE_KEY].forEach((key) =>
    params.delete(key)
  )
  uniqueTags(next.tags).forEach((tag) => params.append(TAG_KEY, tag))
  LIST_STATUS_OPTIONS.filter((status) =>
    next.statuses.includes(status)
  ).forEach((status) => params.append(STATUS_KEY, status))
  if (!next.showTemplates) {
    params.set(TEMPLATES_KEY, TEMPLATES_HIDDEN)
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** Clears the quick search and the panel in one URL change (a no-results state's button). */
export const clearAgentSearchAndFilters = (
  search: string,
  config: ListQueryConfig
): string =>
  writeAgentListFilters(
    writeListQuery(search, config, { search: '' }),
    NO_AGENT_LIST_FILTERS
  )

export const hasActiveAgentListFilters = (filters: AgentListFilters): boolean =>
  filters.tags.length > 0 ||
  filters.statuses.length > 0 ||
  !filters.showTemplates

/** Any selected tag (case-insensitive) and any selected status; an empty group does not filter. */
export const matchesAgentListFilters = (
  agent: FilterableAgent,
  filters: AgentListFilters
): boolean => {
  const tagMatch =
    filters.tags.length === 0 ||
    (agent.tags ?? []).some((tag) =>
      filters.tags.some((selected) => sameTag(selected, tag))
    )
  const statusMatch =
    filters.statuses.length === 0 ||
    filters.statuses.includes(statusOf(agent.enabled))
  return tagMatch && statusMatch
}

/** One checkbox of a panel group changed: adds or removes its value (case-insensitive). */
export const toggleFilterValue = (
  selected: readonly string[],
  value: string,
  checked: boolean
): string[] => {
  const others = selected.filter((item) => !sameTag(item, value))
  return checked ? [...others, value] : others
}

/** Every tag in use, once each (case-insensitive), A→Z. */
export const collectAgentTags = (
  agents: readonly FilterableAgent[]
): string[] =>
  uniqueTags(agents.flatMap((agent) => agent.tags ?? [])).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  )
