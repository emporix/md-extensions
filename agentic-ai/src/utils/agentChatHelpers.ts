import type { PatchOperation } from '../services/agentService'
import type { Trigger } from '../types/Agent'

export const CHAT_EMPLOYEE_SCOPE = 'employee'
export const CHAT_API_TRIGGER_TYPE = 'endpoint'
export const AGENT_MANAGE_SCOPE = 'ai.agent_manage'
export const CHAT_AGENT_TAG = 'chat'
/** The AI Assistant routes each question to the best-fitting agent; preselected when the tenant has it enabled. */
export const AI_ASSISTANT_AGENT_ID = 'ai-assistant'

export const hasAgentManageScope = (scopeIds: readonly string[]): boolean =>
  scopeIds.includes(AGENT_MANAGE_SCOPE)

export const canSeeAgentInChat = (
  tags: readonly string[] | undefined,
  canManageAgents: boolean
): boolean => {
  if (canManageAgents) {
    return true
  }
  return (tags ?? []).some((tag) => tag.trim().toLowerCase() === CHAT_AGENT_TAG)
}

export const canEditAgentInChat = (
  agentId: string | null,
  canManageAgents: boolean
): boolean => (agentId?.length ?? 0) > 0 && canManageAgents

export type ChatInvokeGate = 'employee_scope' | 'api_trigger'

const normalizeToken = (value: string): string => value.trim().toLowerCase()

export const shouldRestoreComposerDraft = (
  result: 'ok' | 'error' | 'aborted' | 'ignored'
): boolean => result === 'error' || result === 'aborted'

export const nextSessionId = (
  reset: boolean,
  stored: string | null
): string | null => (reset ? null : stored)

export const nextToolActivityText = (
  toolName: string | null
): string | null => {
  const trimmed = toolName?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : null
}

export const chatErrorLogsPath = (
  sessionId: string | null,
  agentId: string | null
): string => {
  if (sessionId) {
    return `/logs/sessions/${encodeURIComponent(sessionId)}`
  }
  if (agentId) {
    return `/logs/requests?agentId=${encodeURIComponent(agentId)}`
  }
  return '/logs/requests'
}

export const TRANSCRIPT_FOLLOW_THRESHOLD_PX = 80
export const CHAT_TRANSCRIPT_MIN_HEIGHT = 200
export const CHAT_CARD_VIEWPORT_GAP = 16

export const nextChatCardHeight = (
  startHeight: number,
  deltaY: number,
  minHeight: number,
  maxHeight: number
): number =>
  Math.round(Math.min(maxHeight, Math.max(minHeight, startHeight + deltaY)))

export const isTranscriptNearBottom = (
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number
): boolean =>
  scrollHeight - scrollTop - clientHeight <= TRANSCRIPT_FOLLOW_THRESHOLD_PX

export const shouldShowAssistantActivity = (
  streaming: boolean,
  isActiveAssistant: boolean,
  hasText: boolean,
  hasActivity: boolean,
  hasPendingImage: boolean
): boolean =>
  streaming &&
  isActiveAssistant &&
  !hasPendingImage &&
  (!hasText || hasActivity)

export const shouldShowRecommendationEmpty = (
  helperPresent: boolean,
  agentSelected: boolean,
  loading: boolean,
  recommendationCount: number
): boolean =>
  helperPresent && agentSelected && !loading && recommendationCount === 0

export const nextThinkingText = (
  current: string | null,
  content: string | null
): string | null => (content === null ? null : `${current ?? ''}${content}`)

export const nextAgentId = (
  current: string | null,
  enabledIds: readonly string[],
  hasUserMessage: boolean
): string | null => {
  if (current && enabledIds.includes(current)) {
    return current
  }
  if (hasUserMessage) {
    return current
  }
  return defaultAgentId(enabledIds)
}

export const defaultAgentId = (enabledIds: readonly string[]): string | null =>
  enabledIds.includes(AI_ASSISTANT_AGENT_ID)
    ? AI_ASSISTANT_AGENT_ID
    : (enabledIds[0] ?? null)

export const CHAT_AGENT_QUERY_PARAM = 'agent'

export const initialAgentIdFromQuery = (
  requested: string | null
): string | null => requested?.trim() || null

export const nextAgentIdFromQuery = (
  current: string | null,
  requested: string | null,
  enabledIds: readonly string[],
  hasUserMessage: boolean
): string | null => {
  const requestedId = requested?.trim() ?? ''
  if (
    !current &&
    !hasUserMessage &&
    requestedId.length > 0 &&
    enabledIds.includes(requestedId)
  ) {
    return requestedId
  }
  return nextAgentId(current, enabledIds, hasUserMessage)
}

export const isCustomerOnlyRequiredScopes = (
  requiredScopes: readonly string[] | undefined
): boolean => {
  if (!requiredScopes || requiredScopes.length === 0) {
    return false
  }
  const normalized = requiredScopes.map(normalizeToken)
  return normalized.length === 1 && normalized[0] === 'customer'
}

export const isMissingApiTrigger = (
  triggers: readonly Pick<Trigger, 'type'>[] | undefined
): boolean => {
  if (!triggers || triggers.length === 0) {
    return true
  }
  return !triggers.some(
    (trigger) => normalizeToken(trigger.type) === CHAT_API_TRIGGER_TYPE
  )
}

export const getChatInvokeGates = (agent: {
  readonly requiredScopes?: readonly string[]
  readonly triggers?: readonly Pick<Trigger, 'type'>[]
}): ChatInvokeGate[] => {
  const gates: ChatInvokeGate[] = []
  if (isCustomerOnlyRequiredScopes(agent.requiredScopes)) {
    gates.push('employee_scope')
  }
  if (isMissingApiTrigger(agent.triggers)) {
    gates.push('api_trigger')
  }
  return gates
}

export const withEmployeeRequiredScope = (
  requiredScopes: readonly string[] | undefined
): string[] => {
  const current = requiredScopes ?? []
  if (current.some((scope) => normalizeToken(scope) === CHAT_EMPLOYEE_SCOPE)) {
    return [...current]
  }
  return [...current, CHAT_EMPLOYEE_SCOPE]
}

export const withApiEndpointTrigger = (
  triggers: readonly Trigger[] | undefined
): Trigger[] => {
  const current = triggers ?? []
  if (
    current.some(
      (trigger) => normalizeToken(trigger.type) === CHAT_API_TRIGGER_TYPE
    )
  ) {
    return [...current]
  }
  return [...current, { type: CHAT_API_TRIGGER_TYPE, config: null }]
}

export const buildChatInvokePatchOperations = (
  agent: {
    readonly requiredScopes?: readonly string[]
    readonly triggers?: readonly Trigger[]
  },
  gates: readonly ChatInvokeGate[]
): PatchOperation[] => {
  const patches: PatchOperation[] = []
  if (gates.includes('employee_scope')) {
    patches.push({
      op: 'REPLACE',
      path: '/requiredScopes',
      value: withEmployeeRequiredScope(agent.requiredScopes),
    })
  }
  if (gates.includes('api_trigger')) {
    patches.push({
      op: 'REPLACE',
      path: '/triggers',
      value: withApiEndpointTrigger(agent.triggers),
    })
  }
  return patches
}
