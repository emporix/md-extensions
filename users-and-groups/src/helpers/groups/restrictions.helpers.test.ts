import { describe, expect, it } from 'vitest'
import type { CustomInstanceRestriction } from '../../models/CustomInstanceRestriction.model'
import type { Group, Template } from '../../models/Groups.model'
import type { AccessControl } from '../../models/Permissions.model'
import sharedCases from './restriction-cases.json'
import {
  addValues,
  conditionIssue,
  groupScopes,
  hasRestrictionIssues,
  isBuiltInGroupCode,
  isEditableRestriction,
  isValidFieldPath,
  isValidTypeId,
  matchesRestriction,
  restrictionConflicts,
  restrictionIssue,
  typeAccess,
} from './restrictions.helpers'

const restriction = (
  allOf: CustomInstanceRestriction['anyOf'][number]['allOf']
): CustomInstanceRestriction => ({ type: 'PO', anyOf: [{ allOf }] })

const valid = { field: 'mixins.po.code', in: ['1'] }

describe('matching an example, as schema and search do', () => {
  it.each(sharedCases.cases)('$name', (testCase) => {
    const restrictions =
      testCase.restrictions as unknown as CustomInstanceRestriction[]
    expect(
      restrictions.some((r) =>
        matchesRestriction({ type: 'PO', anyOf: r.anyOf }, testCase.mixins, {
          userId: testCase.callerId,
          groupId: 'g1',
        })
      )
    ).toBe(testCase.visible)
  })

  it('compares THIS_GROUP with the id of the group', () => {
    const r = restriction([{ field: 'mixins.po.team', is: 'THIS_GROUP' }])
    const caller = { userId: 'u1', groupId: 'AP-North' }
    expect(matchesRestriction(r, { po: { team: 'ap-north' } }, caller)).toBe(
      true
    )
    expect(matchesRestriction(r, { po: { team: 'other' } }, caller)).toBe(false)
  })
})

describe('ignoring case when values are added', () => {
  it('uses the same rule as matching', () => {
    expect(addValues(['İSTANBUL'], ['istanbul'])).toEqual(['İSTANBUL'])
    expect(addValues(['οδος'], ['ΟΔΟΣ'])).toEqual(['οδος', 'ΟΔΟΣ'])
  })
})

describe('recognising a stored tree', () => {
  it('accepts the contract shapes, also while a row is incomplete', () => {
    expect(
      isEditableRestriction(
        restriction([
          { field: '', in: [] },
          { field: 'mixins.po.user', is: 'CURRENT_USER' },
        ])
      )
    ).toBe(true)
  })

  it.each([
    ['an unknown comparison', [{ field: 'mixins.a.b', is: 'MY_VENDOR' }]],
    ['both in and is', [{ field: 'f', in: ['a'], is: 'THIS_GROUP' }]],
    ['neither in nor is', [{ field: 'f' }]],
    ['an unknown key', [{ field: 'f', in: ['a'], not: true }]],
    ['a value that is not text', [{ field: 'f', in: [1] }]],
    ['no conditions', []],
  ])('rejects %s', (_name, allOf) => {
    expect(isEditableRestriction({ type: 'PO', anyOf: [{ allOf }] })).toBe(
      false
    )
  })

  it('rejects nested operators and missing lists', () => {
    expect(isEditableRestriction({ type: 'PO', anyOf: [] })).toBe(false)
    expect(isEditableRestriction({ type: 'PO', noneOf: [] })).toBe(false)
    expect(
      isEditableRestriction({ type: 'PO', anyOf: [{ anyOf: [valid] }] })
    ).toBe(false)
  })
})

describe('values', () => {
  it('adds trimmed values and skips blanks and other-case duplicates', () => {
    expect(addValues(['München'], [' MÜNCHEN ', '', ' 2 ', 'a\nb'])).toEqual([
      'München',
      '2',
      'a',
      'b',
    ])
  })
})

describe('what blocks Save', () => {
  it.each([
    [{ field: '', in: ['a'] }, 'fieldMissing'],
    [{ field: 'name', in: ['a'] }, 'fieldInvalid'],
    [{ field: `mixins.a.${'b'.repeat(260)}`, in: ['a'] }, 'fieldInvalid'],
    [{ field: 'mixins.a.b', in: [] }, 'valueMissing'],
    [{ field: 'mixins.a.b', in: ['  '] }, 'valueMissing'],
    [{ field: 'mixins.a.b', in: ['x'.repeat(129)] }, 'valueTooLong'],
    [{ field: 'mixins.a.b', in: ['a\u0007'] }, 'valueControl'],
  ])('flags %o as %s', (condition, issue) => {
    expect(conditionIssue(condition)).toBe(issue)
    expect(hasRestrictionIssues([restriction([condition])])).toBe(true)
  })

  it('accepts a comparison and a value at the length limit', () => {
    expect(
      hasRestrictionIssues([
        restriction([
          { field: 'mixins.a.b', in: ['x'.repeat(128)] },
          { field: 'mixins.a.c', is: 'CURRENT_USER' },
        ]),
      ])
    ).toBe(false)
  })

  it('flags more than 10 alternatives, 10 conditions or 200 values', () => {
    const eleven = Array.from({ length: 11 }, () => valid)
    expect(
      restrictionIssue({
        type: 'PO',
        anyOf: eleven.map((condition) => ({ allOf: [condition] })),
      })
    ).toBe('tooManyAlternatives')
    expect(restrictionIssue(restriction(eleven))).toBe('tooManyConditions')
    const many = {
      field: 'mixins.a.b',
      in: Array.from({ length: 101 }, (_, i) => `${i}`),
    }
    expect(restrictionIssue(restriction([many, many]))).toBe('tooManyValues')
    expect(restrictionIssue(restriction([many]))).toBeUndefined()
  })

  it('leaves a tree it cannot edit alone', () => {
    expect(hasRestrictionIssues([{ type: 'PO', noneOf: [] }])).toBe(false)
  })
})

describe('limits on types, fields and groups', () => {
  it('knows the type and field patterns of the contract', () => {
    expect(isValidTypeId('PO_INVOICE2')).toBe(true)
    expect(isValidTypeId('PO__X')).toBe(false)
    expect(isValidTypeId('po')).toBe(false)
    expect(isValidTypeId('A'.repeat(98))).toBe(false)
    expect(isValidFieldPath('mixins.po-1.a_b.c')).toBe(true)
    expect(isValidFieldPath('mixins.po')).toBe(false)
    expect(isValidFieldPath('mixins.po.a b')).toBe(false)
  })

  it('knows the built-in groups, ignoring case', () => {
    expect(isBuiltInGroupCode('bo_admin')).toBe(true)
    expect(isBuiltInGroupCode('CUSTOMER')).toBe(true)
    expect(isBuiltInGroupCode('ap-team')).toBe(false)
    expect(isBuiltInGroupCode(undefined)).toBe(false)
  })
})

describe('access the group gives to a type', () => {
  it.each([
    [['custom.po_read'], 'read'],
    [['custom.po_read_own'], 'read'],
    [['schema.custominstance_read'], 'read'],
    [['custom.po_read', 'custom.po_manage'], 'edit'],
    [['custom.po_read_own', 'custom.po_manage_own'], 'edit'],
    [['schema.custominstance_read', 'schema.custominstance_manage'], 'edit'],
    [['custom.po_manage'], 'editOnly'],
    [['custom.po_manage_own'], 'editOnly'],
    [['schema.custominstance_manage'], 'editOnly'],
    [['custom.po_invoice_read', 'custom.po_restriction--a1b2c3d4e5'], 'none'],
    [[], 'none'],
  ])('%o gives %s', (scopes, access) => {
    expect(typeAccess(scopes, 'PO')).toBe(access)
  })
})

const acs = [
  { id: 'view', scopes: ['custom.po_read'] },
  { id: 'edit', scopes: ['custom.po_manage'] },
  { id: 'aware', scopes: ['custom.po_read'], restrictionAware: true },
] as AccessControl[]
const templates = [{ id: 't1', accessControls: ['edit'] }] as Template[]

describe('the scopes of a group', () => {
  it('include those of its templates', () => {
    expect(
      groupScopes(
        { accessControls: ['view'], templates: ['t1'] },
        acs,
        templates
      )
    ).toEqual(new Set(['custom.po_read', 'custom.po_manage']))
  })

  it('are unknown while a template is not loaded', () => {
    expect(
      groupScopes({ accessControls: [], templates: ['t2'] }, acs, templates)
    ).toBeUndefined()
  })

  it('leave out what a site restriction of the group changes', () => {
    // IAM changes the scope also when a second access control gives it
    expect(
      groupScopes(
        {
          accessControls: ['aware', 'view'],
          templates: [],
          restrictions: ['DE'],
        },
        acs,
        templates
      )
    ).toEqual(new Set())
  })
})

describe('restrictions that another group makes ineffective', () => {
  const group = (id: string, scopes: string[], restricted?: string) => ({
    scopes,
    group: {
      id,
      customInstanceRestrictions: restricted
        ? [{ type: restricted, anyOf: [] }]
        : undefined,
    } as unknown as Group,
  })
  const conflicts = (...list: Array<ReturnType<typeof group>>) =>
    restrictionConflicts(
      list.map((entry) => entry.group),
      (g) => new Set(list.find((entry) => entry.group === g)?.scopes)
    ).map(
      (c) =>
        `${c.restricted.id} ${c.type} ${c.action} ${c.open.map((g) => g.id)}`
    )
  const full = ['custom.po_read', 'custom.po_manage']
  const buyers = group('buyers', full, 'PO')

  it.each([
    ['views everything', ['custom.po_read'], ['read']],
    ['views and edits everything', full, ['read', 'manage']],
    ['holds the right for all types', ['schema.custominstance_read'], ['read']],
    // editing stays limited to what the user sees
    ['edits without viewing', ['custom.po_manage'], []],
    ['has only own rights', ['custom.po_read_own'], []],
    ['concerns another type', ['custom.po_x_read'], []],
    ['concerns a similar name', ['custom.po_manage_read'], []],
  ])('when the other group %s', (_, scopes, actions) => {
    expect(conflicts(buyers, group('other', scopes))).toEqual(
      actions.map((action) => `buyers PO ${action} other`)
    )
  })

  it('reports nothing when every group with the right is restricted', () => {
    expect(conflicts(buyers, group('sellers', full, 'PO'))).toEqual([])
  })

  it('warns about editing when others may view more than the group allows', () => {
    expect(
      conflicts(
        buyers,
        group('sellers', ['custom.po_read'], 'PO'),
        group('editors', ['custom.po_manage'])
      )
    ).toEqual(['buyers PO manage editors', 'sellers PO manage editors'])
  })

  it('takes own rights to view as the limit when no group has the full one', () => {
    expect(
      conflicts(
        group('buyers', ['custom.po_read_own', 'custom.po_manage'], 'PO'),
        group('editors', ['custom.po_manage'])
      )
    ).toEqual([])
  })

  it('reports a restricted group that gives no access itself', () => {
    expect(
      conflicts(group('buyers', [], 'PO'), group('ce', ['custom.po_read']))
    ).toEqual(['buyers PO read ce'])
  })

  it('judges similar type names apart', () => {
    expect(
      conflicts(
        group(
          'buyers',
          ['custom.po_manage_read', 'custom.po_manage_manage'],
          'PO_MANAGE'
        ),
        // custom.po_manage is the right to edit PO
        group('other', full)
      )
    ).toEqual([])
  })
})
