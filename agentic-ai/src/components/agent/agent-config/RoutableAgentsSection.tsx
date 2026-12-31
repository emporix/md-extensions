import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Message } from 'primereact/message'
import { CustomAgent } from '../../../types/Agent'
import { useAppState } from '../../../contexts/AppStateContext'
import { getLocalizedValue } from '../../../utils/agentHelpers'
import { useListReturnSearch } from '../../../hooks/useListQuery'
import {
  ROUTING_MAX_CANDIDATES,
  routableAgents,
} from '../../../utils/agentChatHelpers'

interface RoutableAgentsSectionProps {
  agents: readonly CustomAgent[]
}

/** On the AI Assistant's page: the agents it can route questions to. */
export const RoutableAgentsSection: React.FC<RoutableAgentsSectionProps> = ({
  agents,
}) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // An agent opened from here keeps the list keys, so Back still returns to the filtered list.
  const listReturnSearch = useListReturnSearch()
  const { contentLanguage } = useAppState()
  const routable = useMemo(() => routableAgents(agents), [agents])

  return (
    <div className="routable-agents">
      <h3 className="agent-detail-section-subtitle">{t('routable_agents')}</h3>
      <p className="routable-agents-hint">{t('routable_agents_hint')}</p>
      {routable.length > ROUTING_MAX_CANDIDATES && (
        <Message
          severity="warn"
          className="routable-agents-limit"
          text={t('routable_agents_limit', { max: ROUTING_MAX_CANDIDATES })}
        />
      )}
      {routable.length === 0 ? (
        <p className="routable-agents-empty">{t('routable_agents_empty')}</p>
      ) : (
        <ul className="routable-agents-list">
          {routable.map((agent) => (
            <li key={agent.id} className="routable-agents-item">
              <button
                type="button"
                className="routable-agents-link"
                onClick={() =>
                  void navigate({
                    pathname: `/agents/${encodeURIComponent(agent.id)}/edit`,
                    search: listReturnSearch,
                  })
                }
              >
                {getLocalizedValue(agent.name, contentLanguage) || agent.id}
              </button>
              <span className="routable-agents-id">{agent.id}</span>
              <span className="routable-agents-scopes">
                {agent.requiredScopes && agent.requiredScopes.length > 0
                  ? agent.requiredScopes.join(', ')
                  : t('routable_agents_any_user')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
