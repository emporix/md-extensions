import { describe, expect, it } from 'vitest'
import type { CustomInstanceRestriction } from '../../models/CustomInstanceRestriction.model'
import sharedCases from './restriction-cases.json'
import {
  addValues,
  conditionIssue,
  hasRestrictionIssues,
  isBuiltInGroupCode,
  isEditableRestriction,
  isValidFieldPath,
  isValidTypeId,
  matchesRestriction,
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
