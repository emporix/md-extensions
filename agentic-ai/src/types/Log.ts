export interface LogMessage {
  severity: 'INFO' | 'ERROR' | 'WARNING'
  message: string
  timestamp: string
  isBusinessLog?: boolean
  agentId: string
  agentVersion?: number
  requestId?: string
}

export interface Metadata {
  createdAt: string
  modifiedAt: string
  version: number
}

export interface LogSummary {
  id: string
  agentId: string
  routedBy?: string | null
  requestId: string
  sessionId: string
  messageCount: number
  errorCount: number
  lastActivity: string
  severity: 'INFO' | 'ERROR' | 'WARNING'
  duration?: number
}
export interface RequestLogs {
  id: string
  sessionId: string
  requestId: string
  triggerAgentId: string
  /** The assistant that routed the request (or session) to triggerAgentId, e.g. ai-assistant */
  routedBy?: string | null
  severity: 'INFO' | 'ERROR' | 'WARNING'
  collaborationAgents: string[]
  messages: LogMessage[]
  metadata: Metadata
  duration?: number
  promptTokens?: number
  completionTokens?: number
}
export interface SessionLogs {
  sessionId: string
  triggerAgentId: string
  /** The assistant that routed the request (or session) to triggerAgentId, e.g. ai-assistant */
  routedBy?: string | null
  severity: string
  agents: string[]
  messages?: LogMessage[]
  metadata: Metadata
  duration?: number
}
