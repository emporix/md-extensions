import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import '../../translations/i18n'
import StatusSwitch from './StatusSwitch'
import ReadOnlyForm from './ReadOnlyForm'

const renderSwitch = (props: {
  enabled: boolean
  canManage: boolean
  disabled?: boolean
}) =>
  renderToStaticMarkup(
    <StatusSwitch
      className="detail-enable-switch"
      testId="agentDetail-enableSwitch"
      onToggle={() => undefined}
      {...props}
    />
  )

describe('detail enable switch', () => {
  it('replaces the status dot with a labelled switch', () => {
    const markup = renderSwitch({ enabled: true, canManage: true })
    expect(markup).toContain('detail-enable-switch')
    expect(markup).toContain('p-inputswitch-checked')
    expect(markup).toContain('>Active<')
    expect(markup).not.toContain('detail-status-dot')
  })

  it('can be switched with manage rights', () => {
    expect(renderSwitch({ enabled: false, canManage: true })).not.toMatch(
      /p-inputswitch[^"]*p-disabled/
    )
  })

  it('is disabled while a change is saved', () => {
    expect(
      renderSwitch({ enabled: false, canManage: true, disabled: true })
    ).toMatch(/p-inputswitch[^"]*p-disabled/)
  })

  it('is read-only without manage rights and says why', () => {
    const markup = renderSwitch({ enabled: false, canManage: false })
    expect(markup).toMatch(/p-inputswitch[^"]*p-disabled/)
    expect(markup).toContain('ai.agent_manage permission')
    expect(markup).toContain('>Inactive<')
  })
})

describe('ReadOnlyForm', () => {
  const form = (readOnly: boolean) =>
    renderToStaticMarkup(
      <ReadOnlyForm id="toolDetail" readOnly={readOnly}>
        <input defaultValue="Products" />
      </ReadOnlyForm>
    )

  it('disables every control of the detail form and shows a notice', () => {
    const markup = form(true)
    expect(markup).toMatch(/<fieldset[^>]*disabled=""/)
    expect(markup).toContain('ai-read-only-notice')
    expect(markup).toContain('value="Products"')
  })

  it('leaves the form editable with manage rights', () => {
    const markup = form(false)
    expect(markup).not.toMatch(/<fieldset[^>]*disabled/)
    expect(markup).not.toContain('ai-read-only-notice')
  })
})
