import { describe, expect, it } from 'vitest'
import { GroupUserTypes, type Group } from '../../models/Groups.model'
import type { CustomInstanceRestriction } from '../../models/CustomInstanceRestriction.model'
import { DCP_TEMPLATES } from '../../configs/accessControlsTemplates'
import { removeEmptyValues } from '../utils'
import {
  createGroupForm,
  mapGroupFormToPayload,
  mapGroupToGroupForm,
} from './groupForm.helpers'

const restriction: CustomInstanceRestriction = {
  type: 'PO',
  anyOf: [{ allOf: [{ field: 'mixins.po.team', is: 'THIS_GROUP' }] }],
}

const group = (extra: Partial<Group> = {}): Group =>
  ({
    id: 'g1',
    code: 'g1',
    name: { en: 'AP' },
    description: {},
    accessControls: [],
    templates: [],
    metadata: { version: 3 },
    userType: GroupUserTypes.EMPLOYEE,
    ...extra,
  }) as Group

const payload = (stored: Group, form = mapGroupToGroupForm(stored)) =>
  removeEmptyValues(mapGroupFormToPayload(form, undefined, stored))

describe('templates in the group payload', () => {
  const accessControls = DCP_TEMPLATES[0].accessControls

  it('keeps a standard group that has every access control of a template', () => {
    const stored = group({ accessControls })
    const form = mapGroupToGroupForm(stored)
    expect(mapGroupFormToPayload(form, 't1', stored).templates).toEqual([])
  })

  it('keeps the template of a group that uses one', () => {
    const stored = group({ accessControls, templates: ['t1'] })
    const form = mapGroupToGroupForm(stored)
    expect(mapGroupFormToPayload(form, 't1', stored).templates).toEqual(['t1'])
  })
})

describe('restrictions in the group payload', () => {
  it('sends a loaded set as it was, with the version', () => {
    const result = payload(group({ customInstanceRestrictions: [restriction] }))
    expect(result.customInstanceRestrictions).toEqual([restriction])
    expect(result.metadata).toEqual({ version: 3 })
  })

  it('sends [] when the last one is removed', () => {
    const stored = group({ customInstanceRestrictions: [restriction] })
    const form = {
      ...mapGroupToGroupForm(stored),
      customInstanceRestrictions: [],
    }
    expect(payload(stored, form).customInstanceRestrictions).toEqual([])
  })

  it('leaves the field out when it was neither loaded nor changed', () => {
    expect(payload(group())).not.toHaveProperty('customInstanceRestrictions')
    expect(
      removeEmptyValues(mapGroupFormToPayload(createGroupForm(), undefined))
    ).not.toHaveProperty('customInstanceRestrictions')
  })

  it('does not share the stored objects with the form', () => {
    const stored = group({ customInstanceRestrictions: [restriction] })
    const form = mapGroupToGroupForm(stored)
    expect(form.customInstanceRestrictions?.[0]).not.toBe(restriction)
  })
})
