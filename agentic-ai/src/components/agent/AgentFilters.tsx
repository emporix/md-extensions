import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Checkbox } from 'primereact/checkbox'
import {
  NO_AGENT_LIST_FILTERS,
  hasActiveAgentListFilters,
  toggleFilterValue,
  type AgentListFilters,
} from '../../utils/agentListFilters'
import {
  LIST_STATUS_ACTIVE,
  LIST_STATUS_INACTIVE,
} from '../../utils/listQuery.helpers'

const PREDEFINED = 'predefined'

type FilterOption = { readonly value: string; readonly label: string }

type FilterGroupProps = {
  readonly id: string
  readonly title: string
  readonly options: readonly FilterOption[]
  readonly selected: readonly string[]
  readonly onChange: (selected: string[]) => void
  /** Select all / Reset links; off for a group with a single switch. */
  readonly bulkActions?: boolean
}

const isSelected = (selected: readonly string[], value: string): boolean =>
  selected.some((item) => item.toLowerCase() === value.toLowerCase())

const FilterGroup = ({
  id,
  title,
  options,
  selected,
  onChange,
  bulkActions = true,
}: FilterGroupProps) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(true)
  const listId = `agents-filters-${id}-options`

  return (
    <section
      className="agent-filters-group"
      data-testid={`agents-filters-${id}`}
    >
      <button
        type="button"
        className="agent-filters-group-header"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
      >
        <span>{title}</span>
        <i
          className={`pi ${open ? 'pi-chevron-down' : 'pi-chevron-right'}`}
          aria-hidden
        />
      </button>
      <div id={listId} hidden={!open}>
        {bulkActions && (
          <div className="agent-filters-group-actions">
            <button
              type="button"
              className="agent-filters-link"
              onClick={() => onChange(options.map((option) => option.value))}
            >
              {t('agent_filters_select_all')}
            </button>
            <span className="agent-filters-separator" aria-hidden>
              |
            </span>
            <button
              type="button"
              className="agent-filters-link"
              onClick={() => onChange([])}
            >
              {t('agent_filters_reset_group')}
            </button>
          </div>
        )}
        <ul className="agent-filters-options">
          {options.map((option, index) => {
            const inputId = `agents-filters-${id}-${index}`
            return (
              <li key={option.value}>
                <Checkbox
                  inputId={inputId}
                  checked={isSelected(selected, option.value)}
                  onChange={(event) =>
                    onChange(
                      toggleFilterValue(
                        selected,
                        option.value,
                        event.checked ?? false
                      )
                    )
                  }
                />
                <label htmlFor={inputId}>{option.label}</label>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

type AgentFiltersProps = {
  readonly filters: AgentListFilters
  readonly onChange: (next: AgentListFilters) => void
  /** Every tag in use on custom agents and templates. */
  readonly tags: readonly string[]
  /** Agents left by the quick search and the panel, in both sections. */
  readonly shownCount: number
  readonly totalCount: number
}

/** Filter panel of the AI Agents page, laid out like the partner library filters. */
const AgentFilters = ({
  filters,
  onChange,
  tags,
  shownCount,
  totalCount,
}: AgentFiltersProps) => {
  const { t } = useTranslation()
  // A tag picked from a link stays listed, so it can be unchecked.
  const tagOptions = [
    ...tags,
    ...filters.tags.filter((tag) => !isSelected(tags, tag)),
  ].map((tag) => ({ value: tag, label: tag }))

  return (
    <aside
      className="agent-filters"
      aria-labelledby="agents-filters-title"
      data-testid="agents-filters"
    >
      <h2
        id="agents-filters-title"
        className="section-title agent-filters-title"
      >
        {t('agent_filters_title')}
      </h2>
      <div className="agent-filters-card">
        <div className="agent-filters-summary">
          <span
            className="agent-filters-count"
            data-testid="agents-filters-count"
          >
            {t('agent_filters_count', { shown: shownCount, total: totalCount })}
          </span>
          {hasActiveAgentListFilters(filters) && (
            <button
              type="button"
              className="agent-filters-link"
              data-testid="agents-filters-reset"
              onClick={() => onChange(NO_AGENT_LIST_FILTERS)}
            >
              <i className="pi pi-refresh" aria-hidden />{' '}
              {t('agent_filters_reset')}
            </button>
          )}
        </div>
        <div className="agent-filters-groups">
          <FilterGroup
            id="status"
            title={t('status')}
            options={[
              { value: LIST_STATUS_ACTIVE, label: t('active') },
              { value: LIST_STATUS_INACTIVE, label: t('inactive') },
            ]}
            selected={filters.statuses}
            onChange={(statuses) => onChange({ ...filters, statuses })}
          />
          {tagOptions.length > 0 && (
            <FilterGroup
              id="tags"
              title={t('tags')}
              options={tagOptions}
              selected={filters.tags}
              onChange={(selected) => onChange({ ...filters, tags: selected })}
            />
          )}
          <FilterGroup
            id="template"
            title={t('agent_filters_template')}
            options={[{ value: PREDEFINED, label: t('predefined_agents') }]}
            selected={filters.showTemplates ? [PREDEFINED] : []}
            onChange={(selected) =>
              onChange({
                ...filters,
                showTemplates: selected.includes(PREDEFINED),
              })
            }
            bulkActions={false}
          />
        </div>
      </div>
    </aside>
  )
}

export default AgentFilters
