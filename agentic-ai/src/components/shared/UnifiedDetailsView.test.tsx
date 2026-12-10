import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import '../../translations/i18n'
import UnifiedDetailsView from './UnifiedDetailsView'

const renderDetails = (routedBy?: string | null) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <UnifiedDetailsView
        title="Log Details"
        backButtonText="Back"
        onBack={() => undefined}
        agentId="search-product"
        routedBy={routedBy}
        requestId="r1"
      />
    </MemoryRouter>
  )

describe('UnifiedDetailsView agent', () => {
  it('names the router before the link to the routed agent', () => {
    const markup = renderDetails('ai-assistant')

    expect(markup).toContain('ai-assistant → ')
    expect(markup).toMatch(
      /<a[^>]*href="\/agents\/search-product\/edit"[^>]*>search-product<\/a>/
    )
  })

  it('shows only the agent link for a request sent to the agent directly', () => {
    const markup = renderDetails(null)

    expect(markup).not.toContain('→')
    expect(markup).toContain('>search-product</a>')
  })
})
