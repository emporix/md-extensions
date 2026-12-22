import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { CustomAgent } from '../../types/Agent'
import { AgentCardBaseProps } from '../../types/common'
import { useAppState } from '../../contexts/AppStateContext'
import { getLocalizedValue } from '../../utils/agentHelpers'
import AgentCard from './AgentCard'
import { useAgentExport } from '../../hooks/useAgentExport'
import { AgentIcon } from '../shared/AgentIcon'

interface CustomAgentCardProps extends AgentCardBaseProps {
  agent: CustomAgent
  onConfigure: (agent: CustomAgent) => void
  onRemove: (agentId: string) => void
}

const CustomAgentCard = memo(
  ({
    agent,
    onToggleActive,
    onConfigure,
    onRemove,
    canManage = true,
  }: CustomAgentCardProps) => {
    const appState = useAppState()
    const { t } = useTranslation()
    const { exportAgent, isExporting: isAgentExporting } = useAgentExport()
    const isExporting = isAgentExporting(agent.id)

    const agentName = getLocalizedValue(agent.name, appState.contentLanguage)
    const agentDescription = getLocalizedValue(
      agent.description,
      appState.contentLanguage
    )

    const handleViewLogs = () => {
      const url = `#/logs/sessions?agentId=${agent.id}`
      window.location.href = url
    }

    const getAgentIcon = () => {
      return <AgentIcon icon={agent.icon} />
    }

    const handleExport = () => {
      if (isExporting) return
      void exportAgent(agent.id)
    }

    return (
      <AgentCard
        id={agent.id}
        name={agentName}
        description={agentDescription}
        icon={getAgentIcon()}
        tags={agent.tags}
        enabled={agent.enabled}
        onToggleActive={onToggleActive}
        canManage={canManage}
        onClick={() => onConfigure(agent)}
        actions={[
          {
            icon: 'pi pi-cog',
            label: t('configure'),
            onClick: () => onConfigure(agent),
            className: 'configure-button',
          },
          {
            icon: 'pi pi-bars',
            label: t('view_logs', 'Logs'),
            onClick: handleViewLogs,
            className: 'view-logs-button',
          },
          {
            icon: 'pi pi-upload',
            label: t('export', 'Export'),
            onClick: handleExport,
            disabled: isExporting,
            title: isExporting
              ? t('exporting', 'Exporting...')
              : t('export_agent', 'Export agent'),
            className: 'export-button',
          },
          {
            icon: 'pi pi-trash',
            label: t('remove', 'Remove'),
            onClick: () => onRemove(agent.id),
            disabled: agent.enabled,
            title: agent.enabled
              ? t('cannot_delete_active_agent', 'Cannot delete active agent')
              : t('remove_agent', 'Remove agent'),
            className: 'remove-button',
            requiresManage: true,
          },
        ]}
      />
    )
  }
)

export default CustomAgentCard
