import { useTranslation } from 'react-i18next'

type ListNoResultsProps = {
  readonly id: string
  readonly onClear: () => void
  /** A filter panel narrows the list too; the button clears both. */
  readonly withFilters?: boolean
}

const ListNoResults = ({
  id,
  onClear,
  withFilters = false,
}: ListNoResultsProps) => {
  const { t } = useTranslation()
  return (
    <div
      className="ai-list-no-results"
      role="status"
      data-testid={`${id}-noResults`}
    >
      <i className="pi pi-search" aria-hidden />
      <p>{t(withFilters ? 'list_no_results_filters' : 'list_no_results')}</p>
      <button
        type="button"
        className="text-button"
        data-testid={`${id}-clearSearchButton`}
        onClick={onClear}
      >
        {t(withFilters ? 'list_clear_search_filters' : 'list_clear_search')}
      </button>
    </div>
  )
}

export default ListNoResults
