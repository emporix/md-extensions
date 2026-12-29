import type {
  CustomInstanceRestriction,
  RestrictionCondition,
} from '../../models/CustomInstanceRestriction.model'
import type { Group, Template } from '../../models/Groups.model'
import type { AccessControl } from '../../models/Permissions.model'
import { isObject } from '../utils'
import { isNonDeletableGroupCode } from './systemGroupDelete'

// Limits of the group API: IAM answers 400 above them.
export const MAX_ALTERNATIVES = 10
export const MAX_CONDITIONS = 10
export const MAX_VALUES = 200
export const MAX_VALUE_LENGTH = 128

export type ConditionIssue =
  | 'fieldMissing'
  | 'fieldInvalid'
  | 'valueMissing'
  | 'valueTooLong'
  | 'valueControl'

export type RestrictionIssue =
  | 'tooManyAlternatives'
  | 'tooManyConditions'
  | 'tooManyValues'

export type TypeAccess = 'none' | 'read' | 'edit' | 'editOnly'

export type RestrictionAction = 'read' | 'manage'

/** A restriction that does not count, because `open` give the same right. */
export interface RestrictionConflict {
  type: string
  action: RestrictionAction
  restricted: Group
  open: Group[]
}

export interface Caller {
  userId: string | null
  groupId: string
}

// IAM recreates these groups on updates, so it refuses restrictions on them
const BUILT_IN_GROUP_CODES = [
  'BO_USER',
  'BO_ADMIN',
  'BO_MANAGER',
  'SUPPORT_USER',
  'CUSTOMER',
]
const TYPE_PATTERN = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/
const FIELD_PATTERN = /^mixins(\.[A-Za-z0-9_-]+){2,}$/
// eslint-disable-next-line no-control-regex -- IAM refuses these characters
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f-\u009f]/

export const isBuiltInGroupCode = (code: string | undefined): boolean =>
  isNonDeletableGroupCode(code, BUILT_IN_GROUP_CODES)

export const isValidTypeId = (id: string): boolean =>
  id.length <= 97 && TYPE_PATTERN.test(id)

export const isValidFieldPath = (path: string): boolean =>
  path.length <= 256 && FIELD_PATTERN.test(path)

export const newCondition = (): RestrictionCondition => ({
  field: '',
  in: [],
})

export const newRestriction = (type: string): CustomInstanceRestriction => ({
  type,
  anyOf: [{ allOf: [newCondition()] }],
})

const hasOnlyKeys = (
  value: unknown,
  keys: string[]
): value is Record<string, unknown> =>
  isObject(value) && Object.keys(value).every((key) => keys.includes(key))

const isFilledList = (value: unknown): value is unknown[] =>
  Array.isArray(value) && value.length > 0

const isEditableCondition = (condition: unknown): boolean => {
  if (!hasOnlyKeys(condition, ['field', 'in', 'is'])) return false
  if (typeof condition.field !== 'string') return false
  if ('in' in condition === 'is' in condition) return false
  if ('is' in condition) {
    return condition.is === 'CURRENT_USER' || condition.is === 'THIS_GROUP'
  }
  return (
    Array.isArray(condition.in) &&
    condition.in.every((value) => typeof value === 'string')
  )
}

/**
 * Whether the editor can show a stored entry without losing part of it.
 * Anything else is displayed as it is and saved back unchanged.
 */
export const isEditableRestriction = (
  value: unknown
): value is CustomInstanceRestriction =>
  hasOnlyKeys(value, ['type', 'anyOf']) &&
  typeof value.type === 'string' &&
  isFilledList(value.anyOf) &&
  value.anyOf.every(
    (alternative) =>
      hasOnlyKeys(alternative, ['allOf']) &&
      isFilledList(alternative.allOf) &&
      alternative.allOf.every(isEditableCondition)
  )

// Per code point, as schema and search compare: a whole-string toLowerCase
// turns a final sigma into another letter and İ into two characters.
const lowerCase = (value: string): string =>
  Array.from(value, (char) => (char === 'İ' ? 'i' : char.toLowerCase())).join(
    ''
  )

/** Appends what is new: trimmed, one entry per line or tab, ignoring case. */
export const addValues = (current: string[], incoming: string[]): string[] => {
  const result = [...current]
  const known = new Set(current.map(lowerCase))
  for (const value of incoming.flatMap((entry) => entry.split(/[\r\n\t]+/))) {
    const trimmed = value.trim()
    if (!trimmed || known.has(lowerCase(trimmed))) continue
    known.add(lowerCase(trimmed))
    result.push(trimmed)
  }
  return result
}

export const conditionIssue = (
  condition: RestrictionCondition
): ConditionIssue | undefined => {
  if (!condition.field) return 'fieldMissing'
  if (!isValidFieldPath(condition.field)) return 'fieldInvalid'
  if (!('in' in condition)) return undefined
  if (condition.in.length === 0 || condition.in.some((v) => !v.trim())) {
    return 'valueMissing'
  }
  if (condition.in.some((v) => v.length > MAX_VALUE_LENGTH)) {
    return 'valueTooLong'
  }
  if (condition.in.some((v) => CONTROL_CHARACTER.test(v))) return 'valueControl'
  return undefined
}

export const restrictionIssue = (
  restriction: CustomInstanceRestriction
): RestrictionIssue | undefined => {
  if (restriction.anyOf.length > MAX_ALTERNATIVES) return 'tooManyAlternatives'
  if (restriction.anyOf.some((a) => a.allOf.length > MAX_CONDITIONS)) {
    return 'tooManyConditions'
  }
  const values = restriction.anyOf
    .flatMap((alternative) => alternative.allOf)
    .reduce((sum, c) => sum + ('in' in c ? c.in.length : 0), 0)
  return values > MAX_VALUES ? 'tooManyValues' : undefined
}

/** Whether IAM would refuse the list. Entries the editor cannot change pass. */
export const hasRestrictionIssues = (restrictions: unknown[]): boolean =>
  restrictions
    .filter(isEditableRestriction)
    .some(
      (restriction) =>
        restrictionIssue(restriction) !== undefined ||
        restriction.anyOf.some((alternative) =>
          alternative.allOf.some((c) => conditionIssue(c) !== undefined)
        )
    )

/** The value at a `mixins.x.y` path of an instance's mixins. */
export const getFieldValue = (mixins: unknown, field: string): unknown => {
  const [root, ...path] = field.split('.')
  if (root !== 'mixins') return undefined
  return path.reduce<unknown>(
    (value, key) => (isObject(value) ? value[key] : undefined),
    mixins
  )
}

/** The same matching as schema and search: whole text values, ignoring case. */
export const matchesRestriction = (
  restriction: CustomInstanceRestriction,
  mixins: unknown,
  { userId, groupId }: Caller
): boolean => {
  const matches = (condition: RestrictionCondition): boolean => {
    let expected: string[] = []
    if ('in' in condition) expected = condition.in
    else if (condition.is === 'THIS_GROUP') expected = [groupId]
    else if (condition.is === 'CURRENT_USER' && userId) expected = [userId]
    const wanted = new Set(expected.map(lowerCase))
    const actual = getFieldValue(mixins, condition.field)
    return (Array.isArray(actual) ? actual : [actual]).some(
      (value) => typeof value === 'string' && wanted.has(lowerCase(value))
    )
  }
  return restriction.anyOf.some(
    (alternative) =>
      alternative.allOf.length > 0 && alternative.allOf.every(matches)
  )
}

/** What access control scopes alone give on a type. Restriction scopes give none. */
export const typeAccess = (
  scopes: Iterable<string>,
  typeId: string
): TypeAccess => {
  const held = new Set(Array.from(scopes, (scope) => scope.toLowerCase()))
  const base = `custom.${typeId.toLowerCase()}`
  const holds = (action: 'read' | 'manage') =>
    [
      `${base}_${action}`,
      `${base}_${action}_own`,
      `schema.custominstance_${action}`,
    ].some((scope) => held.has(scope))
  const read = holds('read')
  // a manage scope does not let members read
  if (holds('manage')) return read ? 'edit' : 'editOnly'
  return read ? 'read' : 'none'
}

/** Undefined when a template of the group is not loaded. */
export const groupScopes = (
  group: Pick<Group, 'accessControls' | 'templates' | 'restrictions'>,
  accessControls: AccessControl[],
  templates: Template[]
): Set<string> | undefined => {
  const ids = new Set(group.accessControls ?? [])
  for (const templateId of group.templates ?? []) {
    const template = templates.find((t) => t.id === templateId)
    if (!template) return undefined
    for (const id of template.accessControls ?? []) ids.add(id)
  }
  const held = accessControls.filter((ac) => ids.has(ac.id))
  // IAM adds the sites to every scope a restriction-aware access control holds,
  // so such a scope gives no custom instance access
  const siteScopes = new Set(
    group.restrictions?.length
      ? held
          .filter((ac) => ac.restrictionAware)
          .flatMap((ac) => ac.scopes ?? [])
      : []
  )
  return new Set(
    held
      .flatMap((ac) => ac.scopes ?? [])
      .filter((scope) => !siteScopes.has(scope))
  )
}

/**
 * The same rule as IAM: per type and action, a restriction of one group does
 * not count when another group gives the full right without one.
 */
export const restrictionConflicts = (
  groups: Group[],
  scopesOf: (group: Group) => Set<string>
): RestrictionConflict[] => {
  const held = new Map(
    groups.map((group) => [
      group,
      new Set(Array.from(scopesOf(group), (scope) => scope.toLowerCase())),
    ])
  )
  const restrictedTypes = (group: Group) =>
    (group.customInstanceRestrictions ?? []).flatMap(({ type }) =>
      typeof type === 'string' ? [type] : []
    )
  const restricts = (group: Group, type: string) =>
    restrictedTypes(group).some((t) => t.toLowerCase() === type.toLowerCase())
  const holding = (type: string, action: RestrictionAction, suffix = '') =>
    groups.filter((group) =>
      [
        `custom.${type.toLowerCase()}_${action}${suffix}`,
        ...(suffix ? [] : [`schema.custominstance_${action}`]),
      ].some((scope) => held.get(group)?.has(scope))
    )
  // Nobody edits what they cannot see, so a limit on viewing limits editing
  // too. That replaces the group's own restriction only if it is not wider.
  const viewingKeeps = (type: string, restricted: Group) => {
    const full = holding(type, 'read')
    const readers = full.length > 0 ? full : holding(type, 'read', '_own')
    // each group has its own restriction, so another reader adds to the limit
    return readers.length > 0 && readers.every((g) => g === restricted)
  }

  return groups.flatMap((restricted) =>
    restrictedTypes(restricted).flatMap((type) =>
      (['read', 'manage'] as const).flatMap((action) => {
        const open = holding(type, action).filter((g) => !restricts(g, type))
        if (open.length === 0) return []
        if (action === 'manage' && viewingKeeps(type, restricted)) return []
        return [{ type, action, restricted, open }]
      })
    )
  )
}
