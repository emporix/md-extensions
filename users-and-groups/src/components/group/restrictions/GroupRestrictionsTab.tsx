import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useController, useFormContext, useWatch } from 'react-hook-form'
import { PrimaryButton } from '@emporix/component-library'
import type { CustomEntity } from '@emporix/api-calls/next'
import { GroupFormFields } from '../../../helpers/groups/groupForm.helpers'
import {
  isBuiltInGroupCode,
  groupScopes,
  isEditableRestriction,
  newRestriction,
  typeAccess,
  type TypeAccess,
} from '../../../helpers/groups/restrictions.helpers'
import { getApiErrorStatus } from '../../../helpers/api'
import { useGroupData } from '../../../context/Group.provider'
import { usePermissions } from '../../../context/PermissionsProvider'
import { EmployeeDomains } from '../../../configs/accessControls'
import { useCustomEntitiesApi } from '../../../hooks/api/customEntities'
import { useIamApi } from '../../../hooks/api/iam'
import { useLocalizedValue } from '../../../hooks/useLocalizedValue'
import type { Group } from '../../../models/Groups.model'
import type { CustomInstanceRestriction } from '../../../models/CustomInstanceRestriction.model'
import RestrictionCard from './RestrictionCard'
import TypePicker from './TypePicker'
import { useFocusRequest } from './useFocusRequest'
import styles from './GroupRestrictions.module.scss'

const T = 'usersAndGroups.groups.restrictions'

type TypesState = {
  readonly status: 'loading' | 'ready' | 'failed' | 'forbidden'
  readonly values: CustomEntity[]
}

const cardId = (type: string) => `restriction-${type}`
const undoId = (type: string) => `restriction-undo-${type}`
const ADD_ID = 'restriction-add'

const GroupRestrictionsTab = () => {
  const { t } = useTranslation()
  const { group, isPredefinedGroup } = useGroupData()
  const { control } = useFormContext<GroupFormFields>()
  // no rules here: they would not run while another tab is open, so
  // GroupPageActions checks the value before Save
  const { field } = useController({
    name: 'customInstanceRestrictions',
    control,
  })
  const [accessControls, dcpTemplates, oeTemplates, siteRestrictions] =
    useWatch({
      control,
      name: ['accessControls', 'dcpTemplates', 'oeTemplates', 'restrictions'],
    })
  const { hasPermission, tenantAccessControls, templates } = usePermissions()
  const { getAllCustomEntities } = useCustomEntitiesApi()
  const { getAllGroups } = useIamApi()
  const { getUiLangValue } = useLocalizedValue()
  const focus = useFocusRequest()
  const [types, setTypes] = useState<TypesState>({
    status: 'loading',
    values: [],
  })
  const [attempt, setAttempt] = useState(0)
  const [picking, setPicking] = useState(false)
  const [otherGroups, setOtherGroups] = useState<Group[]>([])
  const [groupsFailed, setGroupsFailed] = useState(false)

  const restrictions = field.value ?? []
  const stored = group?.customInstanceRestrictions ?? []

  const blockedBy = () => {
    if (!hasPermission(EmployeeDomains.USERS_AND_GROUPS_MANAGER)) {
      return 'manage'
    }
    if (isPredefinedGroup || isBuiltInGroupCode(group?.code)) {
      return 'predefined'
    }
    return group?.b2b?.legalEntityId ? 'legalEntity' : undefined
  }
  const reason = blockedBy()
  const readOnly = !!reason || types.status === 'forbidden'

  useEffect(() => {
    let active = true
    setTypes({ status: 'loading', values: [] })
    getAllCustomEntities()
      .then((values) => {
        if (active) setTypes({ status: 'ready', values })
      })
      .catch((e: unknown) => {
        console.error(e)
        const status = getApiErrorStatus(e)
        if (!active) return
        setTypes({
          status: status === 401 || status === 403 ? 'forbidden' : 'failed',
          values: [],
        })
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the api hook returns a new function on each render
  }, [attempt])

  useEffect(() => {
    if (readOnly) return
    let active = true
    setGroupsFailed(false)
    getAllGroups()
      .then(({ values }) => {
        if (active) setOtherGroups(values)
      })
      .catch((e: unknown) => {
        console.error(e)
        if (active) setGroupsFailed(true)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the api hook returns a new function on each render
  }, [readOnly])

  if (!group) return null

  const typeName = (type: string) => {
    const name = types.values.find((value) => value.id === type)?.name
    return name && Object.keys(name).length > 0 ? getUiLangValue(name) : type
  }

  // what Save will send: a template only while the form has one selected
  const usesTemplates = !!(dcpTemplates?.length || oeTemplates?.length)
  const savedTemplates = templates[0] ? [templates[0].id] : group.templates
  const scopes = groupScopes(
    {
      accessControls: accessControls ?? [],
      templates: usesTemplates ? savedTemplates : [],
      restrictions: siteRestrictions,
    },
    tenantAccessControls,
    templates
  )
  const accessTo = (type: string): TypeAccess | undefined =>
    scopes && tenantAccessControls.length > 0
      ? typeAccess(scopes, type)
      : undefined

  const copySources = (type: string) =>
    otherGroups
      .filter((other) => other.id !== group.id)
      .flatMap((other) => {
        const restriction = other.customInstanceRestrictions?.find(
          (r) => r.type === type
        )
        if (!isEditableRestriction(restriction)) return []
        const name =
          other.name && Object.keys(other.name).length > 0
            ? getUiLangValue(other.name)
            : other.id
        return [{ groupId: other.id, name, restriction }]
      })

  const removed = stored.filter(
    (old) => !restrictions.some((r) => r.type === old.type)
  )
  const choices = types.values
    .filter((type) => !restrictions.some((r) => r.type === type.id))
    .map((type) => ({
      id: type.id,
      name: typeName(type.id),
      access: t(`${T}.access.label`, {
        access: t(`${T}.access.${accessTo(type.id) ?? 'unknown'}`),
      }),
    }))

  const add = (type: string) => {
    field.onChange([newRestriction(type), ...restrictions])
    setPicking(false)
    focus(cardId(type))
  }
  const remove = (type: string) => {
    field.onChange(restrictions.filter((r) => r.type !== type))
    focus(undoId(type))
  }
  const undo = (old: CustomInstanceRestriction) => {
    // before the first one stored after it: others may still be removed
    const later = stored.slice(stored.indexOf(old) + 1).map((r) => r.type)
    const index = restrictions.findIndex((r) => later.includes(r.type))
    const next = [...restrictions]
    next.splice(index < 0 ? next.length : index, 0, structuredClone(old))
    field.onChange(next)
    focus(cardId(old.type))
  }

  return (
    <div className={styles.tab}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>
            {t('usersAndGroups.groups.tabs.restrictions')}
          </h2>
          <p className={styles.description}>{t(`${T}.description`)}</p>
        </div>
        {!readOnly && (
          <span id={ADD_ID}>
            <PrimaryButton
              data-testid="groupRestrictions-addButton"
              disabled={types.status !== 'ready'}
              onClick={() => setPicking((value) => !value)}
            >
              {t(`${T}.add`)}
            </PrimaryButton>
          </span>
        )}
      </div>

      {reason && <p className={styles.info}>{t(`${T}.readOnly.${reason}`)}</p>}
      {types.status === 'loading' && (
        <p className={styles.muted} role="status">
          {t(`${T}.loading`)}
        </p>
      )}
      {types.status === 'forbidden' && (
        <p className={styles.warning}>{t(`${T}.noPermission`)}</p>
      )}
      {types.status === 'failed' && (
        <p className={styles.error} role="alert">
          {t(`${T}.typesFailed`)}{' '}
          <button
            type="button"
            className={styles.link}
            data-testid="groupRestrictions-retryTypesButton"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t(`${T}.retry`)}
          </button>
        </p>
      )}
      {groupsFailed && <p className={styles.muted}>{t(`${T}.copyFailed`)}</p>}

      {picking && !readOnly && (
        <TypePicker
          types={choices}
          hasTypes={types.values.length > 0}
          onPick={add}
          onCancel={() => {
            setPicking(false)
            document
              .querySelector<HTMLButtonElement>(`#${ADD_ID} button`)
              ?.focus()
          }}
        />
      )}

      {removed.map((old) => (
        <div key={old.type} className={styles.removed} role="status">
          <span>{t(`${T}.removed`, { type: typeName(old.type) })}</span>
          <button
            type="button"
            id={undoId(old.type)}
            className={styles.link}
            data-testid={`groupRestrictions-undoButton-${old.type}`}
            onClick={() => undo(old)}
          >
            {t(`${T}.undo`)}
          </button>
        </div>
      ))}

      {restrictions.length === 0 && (
        <div className={`${styles.card} ${styles.empty}`}>
          <p className={styles.cardTitle}>{t(`${T}.emptyTitle`)}</p>
          <p>{t(`${T}.emptyText`)}</p>
        </div>
      )}

      {restrictions.map((restriction, index) => (
        <RestrictionCard
          key={restriction.type ?? index}
          id={cardId(restriction.type)}
          restriction={restriction}
          typeName={typeName(restriction.type)}
          access={accessTo(restriction.type)}
          groupId={group.id}
          readOnly={readOnly}
          copySources={copySources(restriction.type)}
          onChange={(next) =>
            field.onChange(restrictions.map((r, i) => (i === index ? next : r)))
          }
          onRemove={() => remove(restriction.type)}
        />
      ))}

      <p className={styles.muted}>{t(`${T}.searchNote`)}</p>
      <p className={styles.muted}>{t(`${T}.auditNote`)}</p>
    </div>
  )
}

export default GroupRestrictionsTab
