import { hasAgentManageScope } from './agentChatHelpers'

type ScopeState = {
  readonly scopes: readonly { readonly id: string }[]
  readonly loading: boolean
  readonly failed: boolean
}

/**
 * Edit controls on the AI lists and detail pages need `ai.agent_manage`.
 * While the user's scopes load, or when they could not be loaded, the
 * screens stay read-only.
 */
export const canManageAi = ({ scopes, loading, failed }: ScopeState): boolean =>
  !loading && !failed && hasAgentManageScope(scopes.map((scope) => scope.id))
