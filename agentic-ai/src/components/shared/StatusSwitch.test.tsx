import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import '../../translations/i18n'
import StatusSwitch from './StatusSwitch'

const render = (props: Partial<Parameters<typeof StatusSwitch>[0]> = {}) =>
  renderToStaticMarkup(
    <StatusSwitch
      testId="tools-toggle-slack"
      enabled
      canManage
      onToggle={() => undefined}
      {...props}
    />
  )

describe('StatusSwitch', () => {
  it('shows Active / Inactive next to the switch by default', () => {
    const markup = render({ className: 'detail-enable-switch' })

    expect(markup).toMatch(
      /^<span role="presentation" class="detail-enable-switch switch-with-label">/
    )
    expect(markup).toContain('<span class="switch-label">Active</span>')
  })

  it('names its state on hover instead when the label is hidden', () => {
    const markup = render({
      className: 'ai-list-row-switch',
      showLabel: false,
      enabled: false,
    })

    expect(markup).toMatch(
      /^<span role="presentation" class="ai-list-row-switch switch-with-label" title="Inactive">/
    )
    expect(markup).not.toContain('switch-label"')
  })

  it('explains a blocked switch instead of naming its state', () => {
    expect(render({ showLabel: false, canManage: false })).toContain(
      'title="You need the ai.agent_manage permission to change this."'
    )
    expect(
      render({
        showLabel: false,
        disabled: true,
        disabledTitle: 'Needs a tool',
      })
    ).toContain('title="Needs a tool"')
  })

  it('has no stray class without a className', () => {
    expect(render()).toMatch(
      /^<span role="presentation" class="switch-with-label">/
    )
  })
})
