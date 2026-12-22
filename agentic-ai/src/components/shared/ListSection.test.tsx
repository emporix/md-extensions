import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import '../../translations/i18n'
import ListSection from './ListSection'
import {
  TOOLS_LIST_CONFIG,
  toToolListRow,
  toolSearchValues,
  type ToolListRow,
} from '../../utils/aiListConfigs'
import { parseListQuery, type ListQuery } from '../../utils/listQuery.helpers'
import type { Tool } from '../../types/Tool'
import type { CardAction } from './BaseCard'
import type { ListTableColumn } from './ListTable'
import aiListCss from '../../styles/components/AiList.css?raw'
import { actionsColumnWidth } from '../../utils/listViewHelpers'

const tools: Tool[] = [
  {
    id: 'slack-1',
    name: 'Customer Slack',
    type: 'slack',
    config: {},
    enabled: true,
  },
  {
    id: 'rag-1',
    name: 'Products',
    type: 'rag_emporix',
    config: {},
    enabled: false,
  },
]

const queryOf = (search: string): ListQuery =>
  parseListQuery(search, TOOLS_LIST_CONFIG)

const twoActions = (): CardAction[] => [
  {
    icon: 'pi pi-trash',
    label: 'Remove',
    onClick: () => undefined,
    className: 'remove-button',
    requiresManage: true,
  },
  {
    icon: 'pi pi-cog',
    label: 'Configure',
    onClick: () => undefined,
    className: 'configure-button',
  },
]

const renderSection = (
  search: string,
  items: readonly Tool[] = tools,
  canManage = true,
  rowActions: (row: ToolListRow) => CardAction[] = twoActions,
  columns: readonly ListTableColumn<ToolListRow>[] = [
    { field: 'name', header: 'Name' },
    { field: 'id', header: 'ID' },
  ]
) =>
  renderToStaticMarkup(
    <ListSection<Tool, ToolListRow>
      id="tools"
      items={items}
      searchValues={toolSearchValues}
      query={queryOf(search)}
      onQueryChange={() => undefined}
      canManage={canManage}
      emptyState={<p className="empty">No tools yet</p>}
      renderCards={(visible) => (
        <ul className="cards">
          {visible.map((tool) => (
            <li key={tool.id}>card:{tool.id}</li>
          ))}
        </ul>
      )}
      table={{
        config: TOOLS_LIST_CONFIG,
        columns,
        toRow: toToolListRow,
        onRowClick: () => undefined,
        rowActions,
      }}
    />
  )

describe('ListSection', () => {
  it('shows the quick search and the cards/table switch', () => {
    const markup = renderSection('?q=slack')
    expect(markup).toContain('data-testid="tools-search"')
    expect(markup).toContain('value="slack"')
    expect(markup).toContain('ai-list-view-switcher')
  })

  it('shows only the cards that match the quick search', () => {
    const markup = renderSection('?q=customer')
    expect(markup).toContain('card:slack-1')
    expect(markup).not.toContain('card:rag-1')
  })

  it('replaces the content with a no-results state when nothing matches', () => {
    const markup = renderSection('?q=invoice')
    expect(markup).toContain('data-testid="tools-noResults"')
    expect(markup).toContain('data-testid="tools-clearSearchButton"')
    expect(markup).not.toContain('card:')
  })

  it('shows the empty state of a list without entries', () => {
    const markup = renderSection('?q=invoice', [])
    expect(markup).toContain('No tools yet')
    expect(markup).not.toContain('tools-noResults')
  })

  it('shows table rows instead of cards in table view', () => {
    const markup = renderSection('?view=table')
    expect(markup).toContain('p-datatable')
    expect(markup).toContain('Customer Slack')
    expect(markup).toContain('Products')
    expect(markup).not.toContain('card:')
  })

  it('hides the quick search in table view and ignores its term there', () => {
    const markup = renderSection('?view=table&q=products')
    expect(markup).not.toContain('data-testid="tools-search"')
    expect(markup).toContain('data-testid="tools-viewSwitch"')
    expect(markup).toContain('Products')
    expect(markup).toContain('Customer Slack')
  })

  it('shows the table, not the no-results state, for a term that matches nothing', () => {
    const markup = renderSection('?view=table&q=invoice')
    expect(markup).not.toContain('tools-noResults')
    expect(markup).toContain('p-datatable')
    expect(markup).toContain('Customer Slack')
  })

  it('applies column filters from the URL to the table', () => {
    const markup = renderSection('?view=table&f.status=inactive')
    expect(markup).toContain('Products')
    expect(markup).not.toContain('Customer Slack')
  })

  it('shows the page and page size the URL names', () => {
    const many: Tool[] = Array.from({ length: 12 }, (_, index) => ({
      id: `tool-${String(index + 1).padStart(2, '0')}`,
      name: `Tool ${String(index + 1).padStart(2, '0')}`,
      type: 'slack',
      config: {},
      enabled: true,
    }))
    const secondPage = renderSection('?view=table&page=2', many)
    expect(secondPage).toContain('Tool 11')
    expect(secondPage).toContain('Tool 12')
    expect(secondPage).not.toContain('Tool 01')

    const allRows = renderSection('?view=table&rows=25', many)
    expect(allRows).toContain('Tool 01')
    expect(allRows).toContain('Tool 12')
  })

  it('disables manage-only row actions when read-only', () => {
    const markup = renderSection('?view=table', tools, false)
    const remove =
      markup.match(
        /<button[^>]*data-testid="tools-table-row-remove-button-rag-1"[^>]*>/
      )?.[0] ?? ''
    const configure =
      markup.match(
        /<button[^>]*data-testid="tools-table-row-configure-button-rag-1"[^>]*>/
      )?.[0] ?? ''
    expect(remove).toContain('disabled=""')
    expect(configure).not.toContain('disabled')
  })

  it('sizes the actions column for the row with the most actions', () => {
    const fourForSlack = (row: ToolListRow): CardAction[] =>
      row.id === 'slack-1'
        ? [
            ...twoActions(),
            { icon: 'pi pi-bars', label: 'Logs', onClick: () => undefined },
            { icon: 'pi pi-upload', label: 'Export', onClick: () => undefined },
          ]
        : twoActions()
    const header = (markup: string) =>
      markup.match(/<th[^>]*ai-list-col-actions[^>]*>/)?.[0] ?? ''

    expect(
      header(renderSection('?view=table', tools, true, fourForSlack))
    ).toContain('width:8.25rem')
    expect(header(renderSection('?view=table'))).toContain('width:6.5rem')
  })

  it('reserves room for more actions when the page asks for it', () => {
    const markup = renderToStaticMarkup(
      <ListSection<Tool, ToolListRow>
        id="tools"
        items={tools}
        searchValues={toolSearchValues}
        query={queryOf('?view=table')}
        onQueryChange={() => undefined}
        canManage
        emptyState={null}
        renderCards={() => null}
        table={{
          config: TOOLS_LIST_CONFIG,
          columns: [{ field: 'id', header: 'ID' }],
          toRow: toToolListRow,
          onRowClick: () => undefined,
          rowActions: twoActions,
          actionSlots: 4,
        }}
      />
    )
    expect(
      markup.match(/<th[^>]*ai-list-col-actions[^>]*>/)?.[0] ?? ''
    ).toContain('width:8.25rem')
  })

  it('uses a fixed actions width and shows action labels when the page asks for them', () => {
    const renderTable = (table: {
      actionsWidth?: string
      labelledActions?: boolean
    }) =>
      renderToStaticMarkup(
        <ListSection<Tool, ToolListRow>
          id="tools"
          items={tools}
          searchValues={toolSearchValues}
          query={queryOf('?view=table')}
          onQueryChange={() => undefined}
          canManage
          emptyState={null}
          renderCards={() => null}
          table={{
            config: TOOLS_LIST_CONFIG,
            columns: [{ field: 'id', header: 'ID' }],
            toRow: toToolListRow,
            onRowClick: () => undefined,
            rowActions: twoActions,
            ...table,
          }}
        />
      )
    const header = (markup: string) =>
      markup.match(/<th[^>]*ai-list-col-actions[^>]*>/)?.[0] ?? ''
    const configure = (markup: string) =>
      markup.match(
        /<button[^>]*data-testid="tools-table-row-configure-button-rag-1"[^>]*>(.*?)<\/button>/
      )?.[1]

    const labelled = renderTable({
      actionsWidth: 'calc(14rem + 8.25rem)',
      labelledActions: true,
    })
    expect(header(labelled)).toContain('width:calc(14rem + 8.25rem)')
    expect(configure(labelled)).toBe(
      '<i class="pi pi-cog" aria-hidden="true"></i>Configure'
    )

    const iconsOnly = renderTable({})
    expect(header(iconsOnly)).toContain('width:6.5rem')
    expect(configure(iconsOnly)).toBe(
      '<i class="pi pi-cog" aria-hidden="true"></i>'
    )
  })

  it('puts the enable switch first in the row actions and keeps the switches in one column', () => {
    const renderTable = (withToggle: boolean) =>
      renderToStaticMarkup(
        <ListSection<Tool, ToolListRow>
          id="tools"
          items={tools}
          searchValues={toolSearchValues}
          query={queryOf('?view=table')}
          onQueryChange={() => undefined}
          canManage
          emptyState={null}
          renderCards={() => null}
          table={{
            config: TOOLS_LIST_CONFIG,
            columns: [{ field: 'id', header: 'ID' }],
            toRow: toToolListRow,
            onRowClick: () => undefined,
            rowActions: (row) =>
              row.id === 'rag-1'
                ? [
                    {
                      icon: 'pi pi-refresh',
                      label: 'Re-index',
                      onClick: () => undefined,
                      className: 'reindex-button',
                    },
                    ...twoActions(),
                  ]
                : twoActions(),
            rowToggle: withToggle
              ? (row) => <span className="row-toggle">toggle:{row.id}</span>
              : undefined,
          }}
        />
      )
    const cells = (markup: string) =>
      [
        ...markup.matchAll(/<div class="ai-list-row-actions">(.*?)<\/div>/g),
      ].map(([, cell]) => cell)
    const header = (markup: string) =>
      markup.match(/<th[^>]*ai-list-col-actions[^>]*>/)?.[0] ?? ''

    const withToggle = renderTable(true)
    const [slackCell, ragCell] = ['slack-1', 'rag-1'].map(
      (id) => cells(withToggle).find((cell) => cell.includes(`-${id}"`)) ?? ''
    )
    expect(slackCell).toMatch(
      /^<span class="row-toggle">toggle:slack-1<\/span><span class="ai-list-action-spacer" style="width:1rem" aria-hidden="true"><\/span><button/
    )
    expect(ragCell).toMatch(
      /^<span class="row-toggle">toggle:rag-1<\/span><button/
    )
    expect(header(withToggle)).toContain('width:9.375rem')
    expect(aiListCss).toMatch(
      /\.ai-list-row-switch \.p-inputswitch \{\s*width: 2\.125rem !important;/
    )

    const withoutToggle = renderTable(false)
    expect(withoutToggle).not.toContain('row-toggle')
    expect(withoutToggle).not.toContain('ai-list-action-spacer')
    expect(header(withoutToggle)).toContain('width:6.5rem')
  })

  it('sizes the actions column for the switch width the stylesheet gives it', () => {
    const switchWidth = Number(
      /\.ai-list-row-switch \.p-inputswitch \{\s*width: ([\d.]+)rem !important;/.exec(
        aiListCss
      )?.[1]
    )
    const added =
      Number.parseFloat(actionsColumnWidth(4, true)) -
      Number.parseFloat(actionsColumnWidth(4))

    expect(switchWidth).toBeGreaterThan(0)
    // The switch plus the 0.75rem gap between it and the first icon.
    expect(added).toBeCloseTo(switchWidth + 0.75)
    expect(aiListCss).toMatch(/\.ai-list-row-actions \{[^}]*gap: 0\.75rem;/)
  })

  it('gives a column with a width that width and leaves the others to share the rest', () => {
    const markup = renderSection('?view=table', tools, true, twoActions, [
      { field: 'id', header: 'ID' },
      { field: 'name', header: 'Name' },
      { field: 'status', header: 'Status', width: '11rem' },
    ])
    const headers = [
      ...markup.matchAll(/<th[^>]*role="columnheader"[^>]*>/g),
    ].map((match) => match[0])
    const headerText = [
      ...markup.matchAll(/<span class="p-column-title">([^<]*)<\/span>/g),
    ].map((match) => match[1])

    expect(headerText.slice(0, 3)).toEqual(['ID', 'Name', 'Status'])
    expect(headers[2]).toContain('width:11rem')
    expect(headers[0]).not.toContain('width:')
    expect(headers[1]).not.toContain('width:')
  })

  it('keeps the row actions together at the right edge of the cell', () => {
    const withExport = (): CardAction[] => [
      ...twoActions(),
      {
        icon: 'pi pi-upload',
        label: 'Export',
        onClick: () => undefined,
        className: 'export-button',
      },
    ]
    const cell =
      renderSection('?view=table', tools, true, withExport).match(
        /<div class="ai-list-row-actions">(.*?)<\/div>/
      )?.[1] ?? ''

    expect(cell.match(/<button[^>]*class="text-button [^"]*"/g)).toHaveLength(3)
    expect(aiListCss).toMatch(
      /\.ai-list-row-actions \{[^}]*justify-content: flex-end/
    )
    // Beats the card rules `.export-button` / `.remove-button { margin-left: auto }`.
    expect(aiListCss).toMatch(
      /\.ai-list-row-actions > \.text-button \{\s*margin-left: 0;\s*\}/
    )
    expect(aiListCss).toMatch(
      /th\.ai-list-col-actions \.p-column-header-content \{\s*justify-content: flex-end;/
    )
  })

  it('applies a filter panel on top of the quick search and clears both from the no-results state', () => {
    const withPanel = (matches: (tool: Tool) => boolean) =>
      renderToStaticMarkup(
        <ListSection<Tool, ToolListRow>
          id="tools"
          items={tools}
          searchValues={toolSearchValues}
          query={queryOf('')}
          onQueryChange={() => undefined}
          canManage
          emptyState={<p className="empty">No tools yet</p>}
          renderCards={(visible) => (
            <ul className="cards">
              {visible.map((tool) => (
                <li key={tool.id}>card:{tool.id}</li>
              ))}
            </ul>
          )}
          panel={{ matches, active: true, onClearAll: () => undefined }}
        />
      )

    const some = withPanel((tool) => tool.id === 'slack-1')
    expect(some).toContain('card:slack-1')
    expect(some).not.toContain('card:rag-1')

    const none = withPanel(() => false)
    expect(none).toContain('No entries match your search and filters.')
    expect(none).toContain('Clear search and filters')
    expect(none).not.toContain('No tools yet')
  })

  it('lets an empty filter dropdown use the clear icon space for its placeholder', () => {
    expect(aiListCss).toMatch(
      /\.p-dropdown-clearable:not\(\.p-inputwrapper-filled\)\s*\.p-dropdown-label \{\s*padding-right: 0\.75rem;/
    )
  })
})
