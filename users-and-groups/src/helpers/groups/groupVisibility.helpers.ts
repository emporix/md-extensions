/**
 * Group-level configuration for custom instance visibility (COP-7708).
 *
 * A custom entity type's visibility rule compares a custom instance field with
 * `restrictions.<key>`, `user.id` or `group.id`. The group's restrictions are
 * written as `key:value` (plus the reserved `user.id:self` and
 * `group.id:self`). iam restricts the group for a type when the group's access
 * controls give the plain `custom.<type>_read` or `_manage` scope and the
 * type's rule reads at least one of those entries; otherwise the group keeps
 * its plain access. A key without a value restricts nothing. Entries without
 * `:` are site restrictions and are left untouched here.
 */

export const RESTRICTION_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,31}$/
export const RESTRICTION_VALUE_PATTERN = /^[A-Za-z0-9._-]{1,32}$/
export const MAX_KEYED_RESTRICTIONS = 30
/** Longest scope iam writes into a token (iam `VisibilityRestrictionRules`). */
export const MAX_SCOPE_LENGTH = 128

/** The longer restricted base of a type, `custom.<type>_manage_restricted--`; its items follow it. */
const longestBase = (typeId: string): string =>
  `custom.${typeId.toLowerCase()}_manage_restricted--`

const RESTRICTION_SOURCE_PREFIX = 'restrictions.'

export interface VisibilityTypeInfo {
  id: string
  name: string
  /** Restriction keys the rule reads, each with the custom instance field it is compared to. */
  keys: Array<{ key: string; field: string }>
  /** The rule also has a `user.id` condition. */
  usesUserId: boolean
  /** Fields compared with the caller's user id. */
  userIdFields: string[]
  /** The rule also has a `group.id` condition. */
  usesGroupId: boolean
  /** Fields compared with the id of the caller's group. */
  groupIdFields: string[]
}

export interface RestrictionKeyUsage {
  key: string
  usedBy: Array<{ typeId: string; typeName: string; field: string }>
}

interface WireEntry {
  field?: unknown
  from?: unknown
}

/** Reads what the editor needs from a stored rule; anything else is ignored. */
export const visibilityTypeInfo = (
  id: string,
  name: string,
  visibility: unknown
): VisibilityTypeInfo | null => {
  const anyOf = (visibility as { anyOf?: unknown })?.anyOf
  if (!Array.isArray(anyOf) || anyOf.length === 0) return null
  const keys: VisibilityTypeInfo['keys'] = []
  const userIdFields: string[] = []
  const groupIdFields: string[] = []
  anyOf.forEach((branch) => {
    const allOf = (branch as { allOf?: unknown })?.allOf
    if (!Array.isArray(allOf)) return
    allOf.forEach((raw: WireEntry) => {
      if (typeof raw?.from !== 'string' || typeof raw.field !== 'string') return
      if (raw.from === 'user.id' && !userIdFields.includes(raw.field)) {
        userIdFields.push(raw.field)
      }
      if (raw.from === 'group.id' && !groupIdFields.includes(raw.field)) {
        groupIdFields.push(raw.field)
      }
      if (raw.from.startsWith(RESTRICTION_SOURCE_PREFIX)) {
        const key = raw.from.slice(RESTRICTION_SOURCE_PREFIX.length)
        if (!keys.some((k) => k.key === key && k.field === raw.field)) {
          keys.push({ key, field: raw.field })
        }
      }
    })
  })
  return {
    id,
    name,
    keys,
    usesUserId: userIdFields.length > 0,
    userIdFields,
    usesGroupId: groupIdFields.length > 0,
    groupIdFields,
  }
}

export const restrictionKeyUsages = (
  types: VisibilityTypeInfo[]
): RestrictionKeyUsage[] => {
  const byKey = new Map<string, RestrictionKeyUsage>()
  types.forEach((type) =>
    type.keys.forEach(({ key, field }) => {
      const usage = byKey.get(key) ?? { key, usedBy: [] }
      usage.usedBy.push({ typeId: type.id, typeName: type.name, field })
      byKey.set(key, usage)
    })
  )
  return Array.from(byKey.values()).sort((a, b) => a.key.localeCompare(b.key))
}

/**
 * Reserved group restriction "Member's own user id": lets visibility rules
 * compare a field with the member's own user id. iam writes it into the
 * group's visibility scopes as `user.id=self`.
 */
export const USER_ID_RESTRICTION = 'user.id:self'
const USER_ID_KEY = 'user.id'

/**
 * Reserved group restriction "Use this group's id in the filter": lets
 * visibility rules compare a field with the group's own id. iam writes it into
 * the group's visibility scopes as `group.id=<groupId>`, so the id must fit a
 * scope (iam `VisibilityRestrictionRules.GROUP_ID_PATTERN`).
 */
export const GROUP_ID_RESTRICTION = 'group.id:self'
export const GROUP_ID_PATTERN = /^[A-Za-z0-9._-]{1,36}$/
const GROUP_ID_KEY = 'group.id'
/** A group without an id yet gets a generated UUID. */
const GENERATED_GROUP_ID_LENGTH = 36

export interface SplitRestrictions {
  site: string[]
  keyed: Map<string, string[]>
  /** The group has `user.id:self`. */
  ownUserId: boolean
  /** The group has `group.id:self`. */
  ownGroupId: boolean
}

export const splitRestrictions = (
  restrictions: string[] | null | undefined
): SplitRestrictions => {
  const site: string[] = []
  const keyed = new Map<string, string[]>()
  let ownUserId = false
  let ownGroupId = false
  ;(restrictions ?? []).forEach((entry) => {
    const at = entry.indexOf(':')
    if (at < 0) {
      site.push(entry)
      return
    }
    if (entry === USER_ID_RESTRICTION) {
      ownUserId = true
      return
    }
    if (entry === GROUP_ID_RESTRICTION) {
      ownGroupId = true
      return
    }
    const key = entry.slice(0, at)
    const value = entry.slice(at + 1)
    keyed.set(key, [...(keyed.get(key) ?? []), value])
  })
  return { site, keyed, ownUserId, ownGroupId }
}

/** Adds or removes `user.id:self`; every other entry keeps its order. */
export const setOwnUserId = (
  restrictions: string[] | null | undefined,
  on: boolean
): string[] => {
  const kept = (restrictions ?? []).filter(
    (entry) => entry !== USER_ID_RESTRICTION
  )
  return on ? [...kept, USER_ID_RESTRICTION] : kept
}

/** Adds or removes `group.id:self`; every other entry keeps its order. */
export const setOwnGroupId = (
  restrictions: string[] | null | undefined,
  on: boolean
): string[] => {
  const kept = (restrictions ?? []).filter(
    (entry) => entry !== GROUP_ID_RESTRICTION
  )
  return on ? [...kept, GROUP_ID_RESTRICTION] : kept
}

/** Whether the group id can be written into a scope (undefined: generated on create, always fits). */
export const isScopeGroupId = (groupId: string | undefined): boolean =>
  groupId === undefined || GROUP_ID_PATTERN.test(groupId)

/**
 * The section is shown when it means something: a custom entity type has a
 * visibility rule, or the group already holds visibility entries.
 */
export const isVisibilitySectionRelevant = (
  types: VisibilityTypeInfo[],
  restrictions: string[] | null | undefined
): boolean => {
  if (types.length > 0) return true
  const { keyed, ownUserId, ownGroupId } = splitRestrictions(restrictions)
  return keyed.size > 0 || ownUserId || ownGroupId
}

/** Replaces the values of one key; site entries and other keys keep their order. */
export const setKeyValues = (
  restrictions: string[] | null | undefined,
  key: string,
  values: string[]
): string[] => {
  const kept = (restrictions ?? []).filter(
    (entry) => !entry.startsWith(`${key}:`)
  )
  const unique = Array.from(
    new Set(values.map((v) => v.trim()).filter(Boolean))
  )
  return [...kept, ...unique.map((value) => `${key}:${value}`)]
}

/**
 * Whether the scopes of the group's access controls give plain read or manage
 * access to the custom instances of a type, the access a visibility
 * restriction narrows. Type scopes are lower case.
 */
export const grantsTypeAccess = (
  scopes: Set<string>,
  typeId: string
): boolean => {
  const base = `custom.${typeId.toLowerCase()}`
  return scopes.has(`${base}_read`) || scopes.has(`${base}_manage`)
}

/** Names of the group's entries that restrict something: keys with a value, `user.id`, `group.id`. */
export const groupEntryNames = ({
  keyed,
  ownUserId,
  ownGroupId,
}: SplitRestrictions): string[] => [
  ...Array.from(keyed.entries())
    .filter(([, values]) => values.some(Boolean))
    .map(([key]) => key),
  ...(ownUserId ? [USER_ID_KEY] : []),
  ...(ownGroupId ? [GROUP_ID_KEY] : []),
]

/** Whether the type's rule reads at least one of the group's entries, so iam restricts the group for it. */
export const readsGroupEntry = (
  type: VisibilityTypeInfo,
  split: SplitRestrictions
): boolean =>
  groupEntryNames(split).some((name) =>
    name === USER_ID_KEY
      ? type.usesUserId
      : name === GROUP_ID_KEY
        ? type.usesGroupId
        : type.keys.some((k) => k.key === name)
  )

export type VisibilityIssue =
  | { code: 'valueInvalid'; key: string; value: string }
  | { code: 'keyInvalid'; key: string }
  | { code: 'tooManyValues'; count: number }
  | {
      code: 'tooLong'
      typeId: string
      typeName: string
      length: number
      max: number
    }
  | { code: 'groupIdInvalid' }

/**
 * The checks iam runs on group create and update for entries with `:`. The length is checked per type with a rule: one
 * value of every key the rule reads (the longest), joined by `#`, must fit after the base of that type. Keys no rule reads
 * are not counted.
 */
export const visibilityIssues = (
  restrictions: string[] | null | undefined,
  groupId?: string,
  types: VisibilityTypeInfo[] = []
): VisibilityIssue[] => {
  const { keyed, ownUserId, ownGroupId } = splitRestrictions(restrictions)
  const issues: VisibilityIssue[] = []
  let count = 0
  const longestItem = new Map<string, number>()
  keyed.forEach((values, key) => {
    count += values.length
    if (!RESTRICTION_KEY_PATTERN.test(key))
      issues.push({ code: 'keyInvalid', key })
    values
      .filter((value) => !RESTRICTION_VALUE_PATTERN.test(value))
      .forEach((value) => issues.push({ code: 'valueInvalid', key, value }))
    longestItem.set(
      key,
      values.reduce(
        (max, value) => Math.max(max, key.length + 1 + value.length),
        0
      )
    )
  })
  // `user.id=self` and `group.id=<id>` are not counted among the keyed restrictions, but they are part of the scope length.
  const userIdItem = `${USER_ID_KEY}=self`.length
  const groupIdItem =
    GROUP_ID_KEY.length + 1 + (groupId?.length ?? GENERATED_GROUP_ID_LENGTH)
  if (ownGroupId && !isScopeGroupId(groupId))
    issues.push({ code: 'groupIdInvalid' })
  if (count > MAX_KEYED_RESTRICTIONS)
    issues.push({ code: 'tooManyValues', count })
  types.forEach((type) => {
    const items = [
      ...type.keys
        .map((k) => k.key)
        .filter((key, index, all) => all.indexOf(key) === index)
        .map((key) => longestItem.get(key))
        .filter((length): length is number => length !== undefined),
      ...(ownUserId && type.usesUserId ? [userIdItem] : []),
      ...(ownGroupId && type.usesGroupId ? [groupIdItem] : []),
    ]
    if (items.length === 0) return
    const length = items.reduce((sum, item) => sum + item, items.length - 1)
    const max = MAX_SCOPE_LENGTH - longestBase(type.id).length
    if (length > max)
      issues.push({
        code: 'tooLong',
        typeId: type.id,
        typeName: type.name,
        length,
        max,
      })
  })
  return issues
}
