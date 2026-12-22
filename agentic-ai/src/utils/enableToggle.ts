import { ApiClientError } from '../services/apiClient'

export type EnableToggleOutcome =
  | { readonly status: 'saved'; readonly enabled: boolean }
  | { readonly status: 'needsForce'; readonly enabled: boolean }
  | {
      readonly status: 'failed'
      readonly enabled: boolean
      readonly error: unknown
    }

type EnableToggleOptions = {
  /** The entity offers a forced disable after the service refuses one. */
  readonly allowForce?: boolean
  readonly force?: boolean
}

const isForceError = (error: unknown): boolean =>
  error instanceof ApiClientError && !!error.force

/**
 * Sends one enabled change. On success the new value stays; when the service
 * asks for a forced disable the change waits for confirmation; any other
 * failure returns the previous value so the switch can revert.
 */
export const applyEnableToggle = async (
  previous: boolean,
  next: boolean,
  patch: (enabled: boolean, force: boolean) => Promise<unknown>,
  { allowForce = false, force = false }: EnableToggleOptions = {}
): Promise<EnableToggleOutcome> => {
  try {
    await patch(next, force)
    return { status: 'saved', enabled: next }
  } catch (error) {
    if (allowForce && !force && !next && isForceError(error)) {
      return { status: 'needsForce', enabled: previous }
    }
    return { status: 'failed', enabled: previous, error }
  }
}

export const enabledPatch = (enabled: boolean) => [
  { op: 'REPLACE' as const, path: '/enabled', value: enabled },
]
