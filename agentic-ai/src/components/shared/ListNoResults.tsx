import { useTranslation } from 'react-i18next'

type ListNoResultsProps = {
  readonly id: string
  readonly onClear: () => void
}

const ListNoResults = ({ id, onClear }: ListNoResultsProps) => {
  const { t } = useTranslation()
  return (
    <div
      className="ai-list-no-results"
      role="status"
      data-testid={`${id}-noResults`}
    >
      <i className="pi pi-search" aria-hidden />
      <p>{t('list_no_results')}</p>
      <button
        type="button"
        className="text-button"
        data-testid={`${id}-clearSearchButton`}
        onClick={onClear}
      >
        {t('list_clear_search')}
      </button>
    </div>
  )
}

export default ListNoResults
