import { afterEach, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18n from '../../translations/i18n'
import BaseCard, { ENABLED_CARD_CLASS, type CardAction } from './BaseCard'

const actions: CardAction[] = [
  {
    icon: 'pi pi-cog',
    label: 'Configure',
    onClick: () => undefined,
    className: 'configure-button',
  },
  {
    icon: 'pi pi-trash',
    label: 'Remove',
    onClick: () => undefined,
    className: 'remove-button',
    requiresManage: true,
  },
]

const renderCard = (
  props: Partial<Parameters<typeof BaseCard>[0]> = {}
): string =>
  renderToStaticMarkup(
    <BaseCard
      id="agent-1"
      title="Support bot"
      description="Answers tickets"
      icon={<span />}
      enabled
      actions={actions}
      onToggleActive={() => undefined}
      {...props}
    />
  )

const buttonTag = (markup: string, className: string): string =>
  markup.match(
    new RegExp(`<button[^>]*class="text-button ${className}"[^>]*>`)
  )?.[0] ?? ''

describe('BaseCard', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('highlights an enabled card that has a switch', () => {
    expect(renderCard()).toContain(ENABLED_CARD_CLASS)
  })

  it('keeps a disabled card white', () => {
    expect(renderCard({ enabled: false })).not.toContain(ENABLED_CARD_CLASS)
  })

  it('does not highlight cards with a status dot or without a switch', () => {
    expect(renderCard({ showStatusDot: true })).not.toContain(
      ENABLED_CARD_CLASS
    )
    expect(renderCard({ onToggleActive: undefined })).not.toContain(
      ENABLED_CARD_CLASS
    )
  })

  it('labels the status in English and German', async () => {
    expect(renderCard()).toContain('>Active<')
    expect(renderCard({ enabled: false })).toContain('>Inactive<')

    await i18n.changeLanguage('de')

    expect(renderCard()).toContain('>Aktiv<')
    expect(renderCard({ enabled: false })).toContain('>Inaktiv<')
  })

  it('disables the switch and manage-only actions when read-only', () => {
    const markup = renderCard({ canManage: false, enabled: false })

    expect(markup).toMatch(/p-inputswitch[^"]*p-disabled/)
    expect(buttonTag(markup, 'remove-button')).toContain('disabled=""')
    expect(buttonTag(markup, 'remove-button')).toContain(
      'ai.agent_manage permission'
    )
    expect(buttonTag(markup, 'configure-button')).not.toContain('disabled')
  })

  it('keeps the switch and actions usable with manage rights', () => {
    const markup = renderCard({ enabled: false })

    expect(markup).not.toMatch(/p-inputswitch[^"]*p-disabled/)
    expect(buttonTag(markup, 'remove-button')).not.toContain('disabled')
  })
})
