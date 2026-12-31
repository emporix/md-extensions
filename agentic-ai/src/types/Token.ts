export interface Token {
  id: string
  name: string
  value?: string // Optional for display, required for upsert
}

export interface TokenCardProps {
  token: Token
  onConfigure: (token: Token) => void
  onRemove: (tokenId: string) => void
  /** False shows the card read-only (no `ai.agent_manage`). */
  canManage?: boolean
}
