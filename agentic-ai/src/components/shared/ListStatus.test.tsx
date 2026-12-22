import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import '../../translations/i18n'
import ListStatus from './ListStatus'
import aiListCss from '../../styles/components/AiList.css?raw'

describe('ListStatus', () => {
  it('shows a green dot and Active for an enabled entry', () => {
    expect(
      renderToStaticMarkup(<ListStatus enabled testId="tools-status-slack" />)
    ).toBe(
      '<span class="ai-list-status" data-testid="tools-status-slack"><span class="ai-list-status-dot ai-list-status-dot--enabled" aria-hidden="true"></span><span class="ai-list-status-label">Active</span></span>'
    )
  })

  it('shows a red dot and Inactive for a disabled entry', () => {
    const markup = renderToStaticMarkup(<ListStatus enabled={false} />)

    expect(markup).toContain('ai-list-status-dot--disabled')
    expect(markup).toContain('>Inactive<')
  })

  it('colours the dot as the detail pages did', () => {
    expect(aiListCss).toMatch(
      /\.ai-list-status-dot--enabled \{\s*background-color: var\(--color-md-green\);/
    )
    expect(aiListCss).toMatch(
      /\.ai-list-status-dot--disabled \{\s*background-color: var\(--color-md-red\);/
    )
  })
})
