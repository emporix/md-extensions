import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentTemplate } from '../../types/Agent'
import { AgentCardBaseProps } from '../../types/common'
import { useAppState } from '../../contexts/AppStateContext'
import { getLocalizedValue } from '../../utils/agentHelpers'
import AgentCard from './AgentCard'
import { AgentIcon } from '../shared/AgentIcon'

interface PredefinedAgentCardProps extends AgentCardBaseProps {
  agent: AgentTemplate
  onAddAgent: (agentId: string) => void
}

const PredefinedAgentCard = memo(
  ({ agent, onAddAgent, canManage = true }: PredefinedAgentCardProps) => {
    const appState = useAppState()
    const { t } = useTranslation()

    const agentName = getLocalizedValue(agent.name, appState.contentLanguage)
    const agentDescription = getLocalizedValue(
      agent.description,
      appState.contentLanguage
    )

    const getAgentIcon = () => {
      return <AgentIcon icon={agent.icon} />
    }

    return (
      <AgentCard
        id={agent.id}
        name={agentName}
        description={agentDescription}
        icon={getAgentIcon()}
        tags={agent.tags}
        enabled={agent.enabled}
        className="predefined-agent-card"
        onClick={canManage ? () => onAddAgent(agent.id) : undefined}
        showStatusDot={true}
        canManage={canManage}
        actions={[
          {
            icon: 'pi pi-plus',
            label: t('add_agent', 'Add Agent'),
            onClick: () => onAddAgent(agent.id),
            disabled: !agent.enabled,
            title: !agent.enabled
              ? t('template_not_enabled', 'This template is not enabled')
              : undefined,
            className: 'add-agent-button',
            requiresManage: true,
          },
        ]}
      />
    )
  }
)

export default PredefinedAgentCard
