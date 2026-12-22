import type { TFunction } from 'i18next'
import type { AgentTemplate } from '../../types/Agent'
import type { CardAction } from '../shared/BaseCard'

/** "Add Agent" from a predefined agent, on its card and its table row. */
export const addAgentFromTemplateAction = (
  t: TFunction,
  template: AgentTemplate,
  onAddAgent: (templateId: string) => void
): CardAction => ({
  icon: 'pi pi-plus',
  label: t('add_agent', 'Add Agent'),
  onClick: () => onAddAgent(template.id),
  disabled: !template.enabled,
  title: template.enabled
    ? undefined
    : t('template_not_enabled', 'This template is not enabled'),
  className: 'add-agent-button',
  requiresManage: true,
})
