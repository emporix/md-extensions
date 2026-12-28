import type { CustomInstanceRestriction } from '../../models/CustomInstanceRestriction.model'
import Localized from '../../models/Localized.model'
import { Group } from '../../models/Groups.model'
import { deepClone } from '../utils'
import { mapAccessControlsToTemplates } from './accessControls.helpers'
import {
  AccessControlsTemplate,
  DCP_TEMPLATES,
  OE_TEMPLATES,
} from '../../configs/accessControlsTemplates'

export enum ServiceType {
  DCP = 'dcp',
  OE = 'oe',
}

export enum RoleType {
  STANDARD = 'standard',
  TEMPLATES = 'templates',
  VENDOR = 'vendor',
}

export interface GroupFormFields {
  id?: string | undefined
  name: Localized
  b2b?: B2B
  description: Localized
  dcpTemplates: AccessControlsTemplate[]
  oeTemplates: AccessControlsTemplate[]
  vendorId?: string
  restrictions?: string[] | null
  accessControls?: string[]
  customInstanceRestrictions?: CustomInstanceRestriction[]
}

export interface B2B {
  legalEntityId: string | null
}

export const createGroupForm = (): GroupFormFields => {
  return {
    id: '',
    b2b: {
      legalEntityId: '',
    },
    name: {},
    description: {},
    dcpTemplates: [],
    oeTemplates: [],
    vendorId: '',
    restrictions: [],
    accessControls: [],
    customInstanceRestrictions: [],
  }
}

/** The role type a group opens with; a new group starts as standard. */
export const getGroupRoleType = (
  group: Pick<Group, 'templates' | 'vendorId'> | undefined
): RoleType => {
  if (group?.templates?.length) return RoleType.TEMPLATES
  if (group?.vendorId) return RoleType.VENDOR
  return RoleType.STANDARD
}

export const mapGroupToGroupForm = (group: Group): GroupFormFields => {
  // A standard group can have all access controls of a template too; filling the
  // templates in would turn it into a template group on the next save
  const accessControls =
    getGroupRoleType(group) === RoleType.TEMPLATES
      ? (group.accessControls ?? [])
      : []
  return {
    id: group.id || '',
    name: group.name || {},
    b2b: {
      legalEntityId: group.b2b?.legalEntityId || '',
    },
    description: group.description || {},
    dcpTemplates: mapAccessControlsToTemplates(accessControls, DCP_TEMPLATES),
    oeTemplates: mapAccessControlsToTemplates(accessControls, OE_TEMPLATES),
    vendorId: group.vendorId || '',
    restrictions: group.restrictions ? [...group.restrictions] : [],
    accessControls: [...(group.accessControls || [])],
    customInstanceRestrictions: deepClone(
      group.customInstanceRestrictions ?? []
    ),
  }
}

export const mapGroupFormToPayload = (
  form: GroupFormFields,
  templateId: string | undefined,
  group?: Group
): Partial<Group> => {
  const usesTemplates =
    form.oeTemplates.length > 0 || form.dcpTemplates.length > 0

  // IAM keeps the stored restrictions when the field is missing and removes
  // them all on [], so it is sent only when there were or are some
  const restrictions = form.customInstanceRestrictions ?? []
  const sendsRestrictions =
    restrictions.length > 0 || !!group?.customInstanceRestrictions?.length

  return {
    ...(group ? group : {}),
    ...(sendsRestrictions ? { customInstanceRestrictions: restrictions } : {}),
    id: form.id,
    name: form.name,
    description: form.description,
    b2b: {
      legalEntityId: form.b2b?.legalEntityId || '',
    },
    accessControls: form.accessControls ?? [],
    templates: usesTemplates && templateId ? [templateId] : [],
    vendorId: form.vendorId,
    restrictions:
      form.restrictions && form.restrictions.length > 0
        ? form.restrictions
        : null,
  }
}
