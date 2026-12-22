import { describe, expect, it } from 'vitest'
import {
  GROUP_ID_RESTRICTION,
  grantsTypeAccess,
  groupEntryNames,
  isScopeGroupId,
  isVisibilitySectionRelevant,
  readsGroupEntry,
  restrictionKeyUsages,
  setKeyValues,
  setOwnGroupId,
  setOwnUserId,
  splitRestrictions,
  USER_ID_RESTRICTION,
  visibilityIssues,
  visibilityTypeInfo,
  type VisibilityTypeInfo,
} from './groupVisibility.helpers'

const rule = (...branches: Array<Array<[string, string]>>) => ({
  anyOf: branches
    .map((allOf) => allOf.map(([field, from]) => ({ field, from })))
    .map((allOf) => ({ allOf })),
})

const typeInfo = (
  id: string,
  keys: string[],
  usesUserId: boolean,
  usesGroupId: boolean
): VisibilityTypeInfo => ({
  id,
  name: id,
  keys: keys.map((key) => ({ key, field: `mixins.${id}.${key}` })),
  usesUserId,
  userIdFields: usesUserId ? [`mixins.${id}.userAction`] : [],
  usesGroupId,
  groupIdFields: usesGroupId ? [`mixins.${id}.businessUnit`] : [],
})

/** A 32-character type id: its longest base leaves 69 characters, the limit iam used for every group before. */
const longType = typeInfo(
  'T'.repeat(32),
  ['a'.repeat(32), 'companyCode'],
  true,
  true
)
const nonPo = typeInfo('NON_PO_INVOICE', ['companyCode'], true, true)
const po = typeInfo('PO_INVOICE', ['companyCode', 'vendorId'], false, false)

const tooLongIssue = (
  type: VisibilityTypeInfo,
  length: number,
  max: number
) => ({ code: 'tooLong', typeId: type.id, typeName: type.name, length, max })

describe('visibilityTypeInfo', () => {
  it('returns null without a rule', () => {
    expect(visibilityTypeInfo('PO', 'PO', undefined)).toBeNull()
    expect(visibilityTypeInfo('PO', 'PO', { anyOf: [] })).toBeNull()
  })

  it('reads the restriction keys and the user id fields', () => {
    const info = visibilityTypeInfo(
      'PO',
      'PO Invoice',
      rule(
        [['mixins.PO.companyCode', 'restrictions.companyCode']],
        [
          ['mixins.PO.companyCode', 'restrictions.companyCode'],
          ['mixins.PO.assignee', 'user.id'],
        ]
      )
    )
    expect(info).toEqual({
      id: 'PO',
      name: 'PO Invoice',
      keys: [{ key: 'companyCode', field: 'mixins.PO.companyCode' }],
      usesUserId: true,
      userIdFields: ['mixins.PO.assignee'],
      usesGroupId: false,
      groupIdFields: [],
    })
  })

  it('reads the group id fields', () => {
    const info = visibilityTypeInfo(
      'PO',
      'PO',
      rule([['mixins.PO.ownerGroup', 'group.id']])
    )
    expect(info).toMatchObject({
      usesUserId: false,
      usesGroupId: true,
      groupIdFields: ['mixins.PO.ownerGroup'],
    })
  })
})

describe('restrictionKeyUsages', () => {
  it('lists every custom entity and field that reads a key, sorted by key', () => {
    const a = visibilityTypeInfo(
      'A',
      'A',
      rule([['mixins.A.companyCode', 'restrictions.companyCode']])
    )!
    const b = visibilityTypeInfo(
      'B',
      'B',
      rule(
        [['mixins.B.code', 'restrictions.companyCode']],
        [['mixins.B.unit', 'restrictions.businessUnit']]
      )
    )!
    expect(restrictionKeyUsages([a, b])).toEqual([
      {
        key: 'businessUnit',
        usedBy: [{ typeId: 'B', typeName: 'B', field: 'mixins.B.unit' }],
      },
      {
        key: 'companyCode',
        usedBy: [
          { typeId: 'A', typeName: 'A', field: 'mixins.A.companyCode' },
          { typeId: 'B', typeName: 'B', field: 'mixins.B.code' },
        ],
      },
    ])
  })
})

describe('splitRestrictions', () => {
  it('separates site restrictions, keyed values and user.id:self', () => {
    expect(
      splitRestrictions([
        'DE',
        'companyCode:0101',
        USER_ID_RESTRICTION,
        'companyCode:0102',
      ])
    ).toEqual({
      site: ['DE'],
      keyed: new Map([['companyCode', ['0101', '0102']]]),
      ownUserId: true,
      ownGroupId: false,
    })
  })

  it('handles a missing list', () => {
    expect(splitRestrictions(undefined)).toEqual({
      site: [],
      keyed: new Map(),
      ownUserId: false,
      ownGroupId: false,
    })
  })
})

describe('setKeyValues', () => {
  it('replaces the values of one key and keeps everything else', () => {
    expect(
      setKeyValues(
        ['DE', 'companyCode:0101', USER_ID_RESTRICTION, 'unit:BS'],
        'companyCode',
        [' 8000 ', '8000', '', '8910']
      )
    ).toEqual([
      'DE',
      USER_ID_RESTRICTION,
      'unit:BS',
      'companyCode:8000',
      'companyCode:8910',
    ])
  })

  it('removes a key when it gets no values', () => {
    expect(setKeyValues(['DE', 'companyCode:0101'], 'companyCode', [])).toEqual(
      ['DE']
    )
  })
})

describe('setOwnUserId', () => {
  it('adds user.id:self once and removes it again', () => {
    const on = setOwnUserId(['DE', 'companyCode:0101'], true)
    expect(on).toEqual(['DE', 'companyCode:0101', USER_ID_RESTRICTION])
    expect(setOwnUserId(on, true)).toEqual(on)
    expect(setOwnUserId(on, false)).toEqual(['DE', 'companyCode:0101'])
  })
})

describe('visibilityIssues', () => {
  it('accepts valid values and user.id:self', () => {
    expect(
      visibilityIssues(['DE', 'companyCode:0101', USER_ID_RESTRICTION])
    ).toEqual([])
  })

  it('reports invalid keys and values', () => {
    expect(visibilityIssues(['1bad:x', 'companyCode:a b'])).toEqual([
      { code: 'keyInvalid', key: '1bad' },
      { code: 'valueInvalid', key: 'companyCode', value: 'a b' },
    ])
  })

  it('does not count user.id:self among the 30 keyed restrictions', () => {
    const thirty = Array.from({ length: 30 }, (_, i) => `cc:${i}`)
    expect(visibilityIssues([...thirty, USER_ID_RESTRICTION])).toEqual([])
    expect(visibilityIssues([...thirty, 'cc:30'])).toEqual([
      { code: 'tooManyValues', count: 31 },
    ])
  })

  it('counts user.id=self toward the length of a type that reads it, like iam', () => {
    // T(32): "custom." 7 + 32 + "_manage_restricted--" 20 = 59, 69 left;
    // "a(32)=xx" 35 + 1 + "user.id=self" 12 + 1 + "companyCode=" + 8 characters 20 = 69
    const types = [longType]
    const fits = [
      'a'.repeat(32) + ':xx',
      USER_ID_RESTRICTION,
      'companyCode:' + '2'.repeat(8),
    ]
    expect(visibilityIssues(fits, undefined, types)).toEqual([])
    const tooLong = [
      'a'.repeat(32) + ':xx',
      USER_ID_RESTRICTION,
      'companyCode:' + '2'.repeat(9),
    ]
    expect(visibilityIssues(tooLong, undefined, types)).toEqual([
      tooLongIssue(longType, 70, 69),
    ])
  })

  it('counts only the keys each rule reads, so a company code, a vendor id, the user id and the group id fit together', () => {
    // all four joined are 71, but NON_PO_INVOICE reads companyCode, user.id and group.id (54 of 87) and PO_INVOICE
    // reads companyCode and vendorId (33 of 91)
    const restrictions = [
      'companyCode:0101',
      'vendorId:V100005',
      GROUP_ID_RESTRICTION,
      USER_ID_RESTRICTION,
    ]
    expect(
      visibilityIssues(restrictions, 'cop7708-ap-0101', [nonPo, po])
    ).toEqual([])
  })

  it('checks no length without a type that reads the keys', () => {
    const long = [
      'k'.repeat(32) + ':' + 'v'.repeat(32),
      'l'.repeat(32) + ':' + 'w'.repeat(32),
    ]
    expect(visibilityIssues(long)).toEqual([])
    expect(visibilityIssues(long, undefined, [nonPo, po])).toEqual([])
  })

  it('names each type whose scope does not fit, with its own limit', () => {
    const restrictions = [
      'companyCode:' + '1'.repeat(32),
      'vendorId:' + '2'.repeat(32),
      USER_ID_RESTRICTION,
      GROUP_ID_RESTRICTION,
    ]
    // NON_PO_INVOICE: 44 + 1 + "group.id=" + 36 = 45 + 1 + 12 = 103 of 87; PO_INVOICE: 44 + 1 + 41 = 86 of 91
    expect(visibilityIssues(restrictions, 'g'.repeat(36), [nonPo, po])).toEqual(
      [tooLongIssue(nonPo, 103, 87)]
    )
  })
})

describe('grantsTypeAccess', () => {
  it.each([['custom.po_invoice_read'], ['custom.po_invoice_manage']])(
    'is true with %s',
    (scope) => {
      expect(grantsTypeAccess(new Set([scope]), 'PO_INVOICE')).toBe(true)
    }
  )

  it.each([
    ['schema.custominstance_read'],
    ['schema.custominstance_manage'],
    ['custom.po_invoice_read_own'],
    ['custom.po_invoice_read_restricted'],
    ['custom-entity-visibility.po_invoice.read'],
    ['custom.non_po_invoice_read'],
  ])('is false with only %s', (scope) => {
    expect(grantsTypeAccess(new Set([scope]), 'PO_INVOICE')).toBe(false)
  })
})

describe('groupEntryNames', () => {
  it('lists the keys with a value and the reserved entries', () => {
    expect(
      groupEntryNames(
        splitRestrictions([
          'DE',
          'region:eu',
          'empty:',
          USER_ID_RESTRICTION,
          GROUP_ID_RESTRICTION,
        ])
      )
    ).toEqual(['region', 'user.id', 'group.id'])
  })

  it('is empty when no entry has a value', () => {
    expect(groupEntryNames(splitRestrictions(['DE', 'region:']))).toEqual([])
  })
})

describe('readsGroupEntry', () => {
  const contract = visibilityTypeInfo(
    'Contract',
    'Contract',
    rule([['mixins.region', 'restrictions.region']], [['owner', 'user.id']])
  )!
  const team = visibilityTypeInfo(
    'Team',
    'Team',
    rule([['mixins.team', 'group.id']])
  )!

  it('is true when the rule reads a key the group has a value for', () => {
    expect(readsGroupEntry(contract, splitRestrictions(['region:eu']))).toBe(
      true
    )
  })

  it('is false for a key without a value', () => {
    expect(readsGroupEntry(contract, splitRestrictions(['region:']))).toBe(
      false
    )
  })

  it('is false when the rule reads none of the group keys', () => {
    expect(
      readsGroupEntry(contract, splitRestrictions(['companyCode:0101']))
    ).toBe(false)
  })

  it('matches user.id:self and group.id:self only with a rule reading them', () => {
    expect(
      readsGroupEntry(contract, splitRestrictions([USER_ID_RESTRICTION]))
    ).toBe(true)
    expect(
      readsGroupEntry(contract, splitRestrictions([GROUP_ID_RESTRICTION]))
    ).toBe(false)
    expect(
      readsGroupEntry(team, splitRestrictions([GROUP_ID_RESTRICTION]))
    ).toBe(true)
    expect(
      readsGroupEntry(team, splitRestrictions([USER_ID_RESTRICTION]))
    ).toBe(false)
  })
})

describe('group.id:self', () => {
  it('is reported apart from the keyed values and toggled by setOwnGroupId', () => {
    const on = setOwnGroupId(['DE', 'companyCode:0101'], true)
    expect(on).toEqual(['DE', 'companyCode:0101', GROUP_ID_RESTRICTION])
    expect(splitRestrictions(on)).toMatchObject({
      keyed: new Map([['companyCode', ['0101']]]),
      ownGroupId: true,
    })
    expect(setOwnGroupId(on, true)).toEqual(on)
    expect(setOwnGroupId(on, false)).toEqual(['DE', 'companyCode:0101'])
  })

  it.each([
    [undefined, true],
    ['3f2c9a1e-7b4d-4c2a-9f1e-0a1b2c3d4e5f', true],
    ['G-AP_1.x', true],
    ['my group', false],
    ['g'.repeat(37), false],
  ])('group id %s fits a scope: %s', (groupId, expected) => {
    expect(isScopeGroupId(groupId)).toBe(expected)
  })

  it('flags a group id that cannot be used', () => {
    expect(visibilityIssues([GROUP_ID_RESTRICTION], 'my group')).toContainEqual(
      { code: 'groupIdInvalid' }
    )
  })

  it('counts group.id=<id> toward the length of a type that reads it, a new group as 36', () => {
    // T(32) leaves 69: "a(32)=xx" 35 + 1 + "group.id=G-3111111" 18 + 1 + "companyCode=2" 13 = 68
    const base = ['a'.repeat(32) + ':xx', GROUP_ID_RESTRICTION]
    expect(
      visibilityIssues([...base, 'companyCode:2'], 'G-3111111', [longType])
    ).toEqual([])
    expect(
      visibilityIssues([...base, 'companyCode:222'], 'G-3111111', [longType])
    ).toEqual([tooLongIssue(longType, 70, 69)])
    // a new group: "group.id=" + 36 = 45, so 35 + 1 + 45 + 1 + 13 = 95
    expect(
      visibilityIssues([...base, 'companyCode:2'], undefined, [longType])
    ).toEqual([tooLongIssue(longType, 95, 69)])
  })
})

describe('isVisibilitySectionRelevant', () => {
  const typeWithRule = visibilityTypeInfo(
    'PO',
    'PO',
    rule([['mixins.PO.code', 'restrictions.companyCode']])
  )!

  it('is hidden when no rule exists and the group holds no visibility entries', () => {
    expect(isVisibilitySectionRelevant([], ['DE'])).toBe(false)
    expect(isVisibilitySectionRelevant([], undefined)).toBe(false)
  })

  it('is shown when some custom entity has a rule', () => {
    expect(isVisibilitySectionRelevant([typeWithRule], [])).toBe(true)
  })

  it.each([
    [['companyCode:0101']],
    [['user.id:self']],
    [[GROUP_ID_RESTRICTION]],
  ])('is shown for a group that already holds %s', (restrictions) => {
    expect(isVisibilitySectionRelevant([], restrictions)).toBe(true)
  })
})
