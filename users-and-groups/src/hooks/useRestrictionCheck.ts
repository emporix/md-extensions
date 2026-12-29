import { usePermissions } from '../context/PermissionsProvider'
import {
  groupScopes,
  restrictionConflicts,
  type RestrictionConflict,
} from '../helpers/groups/restrictions.helpers'
import type { Group } from '../models/Groups.model'
import { useCustomInstanceRestrictionsToggle } from './useCustomInstanceRestrictionsToggle'

export type LoadedGroups = Group[] | 'loading' | 'failed'

export type RestrictionCheck =
  /** Toggle off, groups still loading, or no group has a restriction. */
  | { status: 'off' }
  | { status: 'unavailable' }
  | {
      status: 'ready'
      /**
       * The conflicts of `after` that `before` did not have yet. Undefined when
       * it cannot tell: the access controls or a template of a group in `after`
       * are not loaded.
       */
      conflicts: (
        after: string[],
        before?: string[]
      ) => RestrictionConflict[] | undefined
    }

const key = ({ restricted, type, action }: RestrictionConflict) =>
  `${restricted.id}|${type}|${action}`

/** Which restrictions of a user's groups another of the groups overrides. */
export const useRestrictionCheck = (groups: LoadedGroups): RestrictionCheck => {
  const enabled = useCustomInstanceRestrictionsToggle()
  const { tenantAccessControls, templates } = usePermissions()

  if (!enabled || groups === 'loading') return { status: 'off' }
  if (groups === 'failed') return { status: 'unavailable' }
  if (!groups.some((g) => g.customInstanceRestrictions?.length)) {
    return { status: 'off' }
  }
  // only the selected groups are judged
  const conflictsOf = (ids: string[], skipUnknown = false) => {
    const selected = groups.filter((g) => ids.includes(g.id))
    if (!selected.some((g) => g.customInstanceRestrictions?.length)) return []
    // empty without the right to read access controls
    if (tenantAccessControls.length === 0) return undefined
    const scopes = new Map<Group, Set<string>>()
    for (const group of selected) {
      const held = groupScopes(group, tenantAccessControls, templates)
      if (held) scopes.set(group, held)
      else if (!skipUnknown) return undefined
    }
    return restrictionConflicts(selected, (g) => scopes.get(g) ?? new Set())
  }

  return {
    status: 'ready',
    conflicts: (after, before = []) => {
      // a removed group with an unknown template does not hide what was known
      const known = new Set((conflictsOf(before, true) ?? []).map(key))
      return conflictsOf(after)?.filter((c) => !known.has(key(c)))
    },
  }
}
