import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { AgentIcon } from './AgentIcon'

const wrapperStyle = (markup: string): string =>
  /^<span[^>]*style="([^"]*)"/.exec(markup)?.[1] ?? ''

describe('AgentIcon', () => {
  it('leaves the width of a custom icon to the consuming class', () => {
    const markup = renderToStaticMarkup(
      <AgentIcon icon="robot-checklist" className="agent-option-icon" />
    )
    expect(markup).toMatch(/^<span class="agent-option-icon"/)
    expect(wrapperStyle(markup)).not.toMatch(/width|height/)
  })

  it('draws a custom icon 1em square, as a Font Awesome glyph is tall', () => {
    const markup = renderToStaticMarkup(<AgentIcon icon="robot-checklist" />)
    expect(markup).toContain('<svg style="width:1em;height:1em;display:block"')
  })

  it('falls back to the Font Awesome robot for an unknown key', () => {
    const markup = renderToStaticMarkup(
      <AgentIcon icon="robot-checlist" className="agent-option-icon" />
    )
    expect(markup).toContain('data-icon="robot"')
    expect(markup).toContain('agent-option-icon')
  })
})
