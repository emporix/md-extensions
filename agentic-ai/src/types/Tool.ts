import { Token } from './Token'

export enum RagCustomDatabase {
  QDRANT = 'qdrant',
  INVALID = 'invalid',
}

export const PRODUCT_ENTITY_TYPE = 'product'
export const ORDER_ENTITY_TYPE = 'order'
export const CUSTOMER_ENTITY_TYPE = 'customer'
export const LEGAL_ENTITY_ENTITY_TYPE = 'legal-entity'

export enum RagEntityType {
  PRODUCT = 'product',
  ORDER = 'order',
  CUSTOMER = 'customer',
  LEGAL_ENTITY = 'legal-entity',
  INVALID = 'invalid',
}

export enum RagLlmProvider {
  OPENAI = 'openai',
  EMPORIX_OPENAI = 'emporix_openai',
  SELF_HOSTED_OLLAMA = 'self_hosted_ollama',
}

export const RAG_FIELD_KEY_PATTERN = /^[a-zA-Z0-9_.-]+$/

export interface RagEmporixFieldConfig {
  name?: string
  key?: string
  custom?: boolean
}

export interface RagEmporixFilterFieldConfig {
  key?: string
  description?: string
}

export interface RagCustomEmbeddingConfig {
  model?: string
  token?: Token
}

export interface RagCustomDatabaseConfig {
  url?: string
  type?: RagCustomDatabase
  entityType?: string
  collectionName?: string
  token?: Token
}

export interface RagEmporixEmbeddingConfig {
  provider?: RagLlmProvider
  model?: string
  dimensions?: number
  url?: string
  token?: Token
}

export interface RagEmporixNativeToolConfig {
  prompt?: string
  entityType?: string
  indexedFields?: RagEmporixFieldConfig[]
  filterFields?: RagEmporixFilterFieldConfig[]
  embeddingConfig?: RagEmporixEmbeddingConfig
}

export interface ToolConfig {
  teamId?: string
  tenantId?: string
  defaultInboundAgentId?: string
  allowedOperations?: string[]
  botToken?: string
  prompt?: string
  maxResults?: number
  databaseConfig?: RagCustomDatabaseConfig
  embeddingConfig?: RagCustomEmbeddingConfig | RagEmporixEmbeddingConfig
  entityType?: string
  indexedFields?: RagEmporixFieldConfig[]
  filterFields?: RagEmporixFilterFieldConfig[]
  emporixNativeToolConfig?: RagEmporixNativeToolConfig
}

export interface Tool {
  id: string
  name: string
  type: string
  config: ToolConfig
  enabled?: boolean
}

export interface ToolCardProps {
  tool: Tool
  onToggleActive?: (toolId: string, enabled: boolean) => void | Promise<void>
  onConfigure: (tool: Tool) => void
  onRemove: (toolId: string) => void
  onReindex?: (tool: Tool) => void
  isReindexInProgress?: boolean
  /** False shows the card read-only (no `ai.agent_manage`). */
  canManage?: boolean
}
