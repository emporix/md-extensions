import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import '../../translations/i18n'
import ListToolbar from './ListToolbar'

const position = (markup: string, needle: string): number => {
  const index = markup.indexOf(needle)
  expect(index, `${needle} is rendered`).toBeGreaterThanOrEqual(0)
  return index
}

describe('ListToolbar', () => {
  it('puts the section title, the quick search, then the view switch and the actions on the right in one row', () => {
    const markup = renderToStaticMarkup(
      <ListToolbar
        id="agents"
        title={<h2 className="section-title">My Agents</h2>}
        search=""
        onSearchChange={() => undefined}
        view="cards"
        onViewChange={() => undefined}
        actions={
          <button type="button" data-testid="agents-importButton">
            Import
          </button>
        }
      />
    )

    const row = position(markup, 'class="ai-list-toolbar"')
    const title = position(markup, 'My Agents')
    const search = position(markup, 'data-testid="agents-search"')
    const trailing = position(markup, 'class="ai-list-toolbar-trailing"')
    const viewSwitch = position(markup, 'data-testid="agents-viewSwitch"')
    const importButton = position(markup, 'data-testid="agents-importButton"')

    expect(row).toBeLessThan(title)
    expect(title).toBeLessThan(search)
    expect(search).toBeLessThan(trailing)
    expect(trailing).toBeLessThan(viewSwitch)
    expect(viewSwitch).toBeLessThan(importButton)
  })

  it('keeps the quick search first and the view switch right-aligned when a list has no section title', () => {
    const markup = renderToStaticMarkup(
      <ListToolbar
        id="tools"
        search="slack"
        onSearchChange={() => undefined}
        view="cards"
        onViewChange={() => undefined}
      />
    )

    expect(position(markup, 'data-testid="tools-search"')).toBeLessThan(
      position(markup, 'class="ai-list-toolbar-trailing"')
    )
    expect(markup).toContain('data-testid="tools-viewSwitch"')
    expect(markup).not.toContain('section-title')
  })

  it('hides the quick search in table view and keeps the title, the view switch and the actions', () => {
    const markup = renderToStaticMarkup(
      <ListToolbar
        id="agents"
        title={<h2 className="section-title">My Agents</h2>}
        search="support"
        onSearchChange={() => undefined}
        view="table"
        onViewChange={() => undefined}
        actions={
          <button type="button" data-testid="agents-importButton">
            Import
          </button>
        }
      />
    )

    expect(markup).not.toContain('data-testid="agents-search"')
    expect(markup).not.toContain('ai-list-search')
    expect(position(markup, 'My Agents')).toBeLessThan(
      position(markup, 'class="ai-list-toolbar-trailing"')
    )
    expect(position(markup, 'data-testid="agents-viewSwitch"')).toBeLessThan(
      position(markup, 'data-testid="agents-importButton"')
    )
  })

  it('shows no right-hand group when there is neither a view switch nor an action', () => {
    const markup = renderToStaticMarkup(
      <ListToolbar id="tokens" search="" onSearchChange={() => undefined} />
    )

    expect(markup).toContain('data-testid="tokens-search"')
    expect(markup).not.toContain('ai-list-toolbar-trailing')
  })
})
