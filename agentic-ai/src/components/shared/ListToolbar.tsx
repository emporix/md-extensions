import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { InputText } from 'primereact/inputtext'
import { SelectButton } from 'primereact/selectbutton'
import type { ListView } from '../../utils/listQuery.helpers'
import { useSearchInput } from '../../hooks/useSearchInput'

type ListToolbarProps = {
  readonly id: string
  readonly search: string
  readonly onSearchChange: (value: string) => void
  readonly searchPlaceholder?: string
  readonly view?: ListView
  readonly onViewChange?: (view: ListView) => void
  /** Section title shown first, with the quick search next to it in card view. */
  readonly title?: ReactNode
  /** Section actions shown right-aligned, after the cards/table switch. */
  readonly actions?: ReactNode
}

type ViewOption = {
  readonly iconClassName: string
  readonly label: string
  readonly value: ListView
}

const ListToolbar = ({
  id,
  search,
  onSearchChange,
  searchPlaceholder,
  view,
  onViewChange,
  title,
  actions,
}: ListToolbarProps) => {
  const { t } = useTranslation()
  const { text, onTextChange } = useSearchInput(search, onSearchChange)
  const placeholder = searchPlaceholder ?? t('list_search_placeholder')
  const options: ViewOption[] = [
    {
      iconClassName: 'pi pi-th-large',
      label: t('list_cards_view'),
      value: 'cards',
    },
    {
      iconClassName: 'pi pi-list',
      label: t('list_table_view'),
      value: 'table',
    },
  ]

  const viewTemplate = (option: ViewOption) => (
    <span className="ai-list-view-switcher-item">
      <i className={option.iconClassName} title={option.label} aria-hidden />
      <span className="p-hidden-accessible">{option.label}</span>
    </span>
  )

  const viewSwitch = view && onViewChange && (
    <SelectButton
      id={`${id}-view`}
      className="p-selectbutton-small ai-list-view-switcher"
      value={view}
      options={options}
      optionLabel="label"
      optionValue="value"
      itemTemplate={viewTemplate}
      unselectable={false}
      data-testid={`${id}-viewSwitch`}
      onChange={(event) => {
        if (event.value === 'cards' || event.value === 'table') {
          onViewChange(event.value)
        }
      }}
    />
  )

  // The quick search belongs to the card view: the tables filter by column instead.
  const showSearch = view !== 'table'

  return (
    <div className="ai-list-toolbar">
      {title}
      {showSearch && (
        <div className="ai-list-search">
          <i className="pi pi-search" aria-hidden />
          <InputText
            id={`${id}-search`}
            value={text}
            placeholder={placeholder}
            aria-label={placeholder}
            data-testid={`${id}-search`}
            onChange={(event) => onTextChange(event.target.value)}
          />
        </div>
      )}
      {(viewSwitch || actions) && (
        <div className="ai-list-toolbar-trailing">
          {viewSwitch}
          {actions}
        </div>
      )}
    </div>
  )
}

export default ListToolbar
