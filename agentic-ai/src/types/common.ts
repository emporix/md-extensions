export interface AppState {
  tenant: string
  language: string
  token: string
  contentLanguage: string
}

export interface AgentCardBaseProps {
  onToggleActive: (agentId: string, enabled: boolean) => void | Promise<void>
  /** False shows the card read-only (no `ai.agent_manage`). */
  canManage?: boolean
}

export type AgentStatus = 'active' | 'inactive'

export type ImportSummaryState =
  | 'ENABLED'
  | 'DISABLED'
  | 'TO_CREATE'
  | 'EXISTS'
  | 'FAILED'

export type ImportDetailsCode =
  | 'MISSING_FUNCTION'
  | 'MISSING_TOKEN'
  | 'MISSING_OAUTH'
  | 'NOT_IMPORTABLE'
  | 'ALREADY_EXISTS'
  | 'AGENT_IMPORTED_DISABLED'
  | 'IMPORT_FAILED'
