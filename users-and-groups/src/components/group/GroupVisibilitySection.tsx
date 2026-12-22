import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useController, useFormContext, useWatch } from 'react-hook-form'
import { Chips, Message, SecondaryButton } from '@emporix/component-library'
import SectionBox from '../shared/SectionBox'
import { useDashboardContext } from '../../context/Dashboard.context'
import { useConfigurationApi } from '../../hooks/api/configuration'
import { useCustomEntitiesApi } from '../../hooks/api/customEntities'
import { usePermissions } from '../../context/PermissionsProvider'
import { EmployeeDomains } from '../../configs/accessControls'
import { useGroupData } from '../../context/Group.provider'
import { useGroupRole } from '../../context/GroupRole.provider'
import { GroupFormFields } from '../../helpers/groups/groupForm.helpers'
import {
  grantsTypeAccess,
  groupEntryNames,
  isScopeGroupId,
  isVisibilitySectionRelevant,
  readsGroupEntry,
  RestrictionKeyUsage,
  restrictionKeyUsages,
  setKeyValues,
  setOwnGroupId,
  setOwnUserId,
  splitRestrictions,
  VisibilityTypeInfo,
  visibilityIssues,
  visibilityTypeInfo,
} from '../../helpers/groups/groupVisibility.helpers'
import styles from './GroupVisibilitySection.module.scss'

const T = 'usersAndGroups.groups.visibility'

const GroupVisibilitySection = () => {
  const { t } = useTranslation()
  const { tenant } = useDashboardContext()
  const { control, trigger } = useFormContext<GroupFormFields>()
  const formId = useWatch({ control, name: 'id' })
  const watchedAccessControls = useWatch({ control, name: 'accessControls' })
  const { hasPermission } = usePermissions()
  const { accessControlsByRole } = useGroupRole()
  const { isPredefinedGroup, group } = useGroupData()
  const routeGroupId = group?.id
  /** A new group uses the id typed in the form; an empty one is generated on create. */
  const groupId = routeGroupId ?? (formId || undefined)
  const canManage =
    !isPredefinedGroup &&
    hasPermission(EmployeeDomains.USERS_AND_GROUPS_MANAGER)
  const { getRestrictions, getSyncBetweenRestrictionsAndSiteCodes } =
    useConfigurationApi()
  const { getAllCustomEntities } = useCustomEntitiesApi()

  const [types, setTypes] = useState<VisibilityTypeInfo[]>([])
  const [siteValues, setSiteValues] = useState<string[]>([])
  const [synced, setSynced] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  /** Keys added in this session that have no value yet. */
  const [pendingKeys, setPendingKeys] = useState<string[]>([])
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    setPendingKeys([])
    setPicking(false)
  }, [routeGroupId])

  useEffect(() => {
    // Nothing of the previous tenant stays while the new tenant loads.
    setTypes([])
    setSiteValues([])
    setSynced(false)
    setLoadFailed(false)
    setLoading(true)
    if (!tenant) return
    let active = true
    const load = async () => {
      try {
        const customEntities = await getAllCustomEntities()
        const withRules = customEntities
          .map((type) =>
            visibilityTypeInfo(
              type.id,
              type.name?.en || Object.values(type.name ?? {})[0] || type.id,
              type.visibility
            )
          )
          .filter((info): info is VisibilityTypeInfo => info !== null)
        if (active) setTypes(withRules)
      } catch (e) {
        console.error(e)
        if (active) setLoadFailed(true)
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    const loadTenantValues = async () => {
      try {
        const [config, sync] = await Promise.all([
          getRestrictions(),
          getSyncBetweenRestrictionsAndSiteCodes().catch(() => undefined),
        ])
        const values = (
          Array.isArray(config?.value) ? config.value : []
        ).filter(
          (value: unknown): value is string =>
            typeof value === 'string' && !value.includes(':')
        )
        if (!active) return
        setSiteValues(Array.from(new Set<string>(values)).sort())
        setSynced(Boolean(sync?.value))
      } catch (e) {
        console.error(e)
      }
    }
    void loadTenantValues()
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per tenant
  }, [tenant])

  // useController marks the array field dirty through field.onChange, like
  // AccessControlsTable does for accessControls. The rule keeps Save disabled
  // while iam would reject the restrictions (react-hook-form re-registers it
  // on every render, so it sees the loaded types).
  const { field: restrictionsField } = useController({
    name: 'restrictions',
    control,
    defaultValue: [],
    rules: {
      validate: (value) =>
        visibilityIssues(value, groupId, types).length === 0 ||
        t(`${T}.errors.invalid`),
    },
  })
  const restrictions = restrictionsField.value ?? []

  useEffect(() => {
    // the rule reads the types, so check again once they are loaded
    void trigger('restrictions')
  }, [types, groupId, trigger])

  const usages = useMemo(() => restrictionKeyUsages(types), [types])
  const split = splitRestrictions(restrictions)
  const { site: groupSites, keyed, ownUserId, ownGroupId } = split
  const issues = visibilityIssues(restrictions, groupId, types)
  const groupIdUsable = isScopeGroupId(groupId)

  const updateOwnUserId = (on: boolean) =>
    restrictionsField.onChange(setOwnUserId(restrictions, on))

  const updateOwnGroupId = (on: boolean) =>
    restrictionsField.onChange(setOwnGroupId(restrictions, on))

  const setValues = (key: string, values: string[]) =>
    restrictionsField.onChange(setKeyValues(restrictions, key, values))

  const userIdTypes = types.filter((type) => type.usesUserId)
  const groupIdTypes = types.filter((type) => type.usesGroupId)
  /** Scopes of every access control assigned to the group. */
  const groupScopes = useMemo(() => {
    const assigned = new Set(watchedAccessControls ?? [])
    return new Set(
      accessControlsByRole
        .filter((ac) => assigned.has(ac.id))
        .flatMap((ac) => ac.scopes ?? [])
    )
  }, [watchedAccessControls, accessControlsByRole])
  const accessKnown = accessControlsByRole.length > 0
  const unreached = (
    entries: Array<{ typeId: string; typeName: string }>
  ): string[] =>
    accessKnown
      ? Array.from(
          new Set(
            entries
              .filter((e) => !grantsTypeAccess(groupScopes, e.typeId))
              .map((e) => e.typeName)
          )
        )
      : []
  /** The group's entries that restrict something. */
  const entryNames = groupEntryNames(split)
  /**
   * Types the group reads but whose rule reads none of its entries: iam does
   * not restrict the group for them, so its members see every instance.
   */
  const orphanTypes =
    accessKnown && entryNames.length > 0
      ? types.filter(
          (type) =>
            grantsTypeAccess(groupScopes, type.id) &&
            !readsGroupEntry(type, split)
        )
      : []
  const addedKeys = usages.filter(
    (usage) =>
      (keyed.get(usage.key) ?? []).length > 0 || pendingKeys.includes(usage.key)
  )
  /** Keys the group holds that no rule reads (any more): shown so they can be removed. */
  const unusedKeys: RestrictionKeyUsage[] = loading
    ? []
    : Array.from(keyed.keys())
        .filter((key) => !usages.some((usage) => usage.key === key))
        .map((key) => ({ key, usedBy: [] }))
  const availableKeys = usages.filter((usage) => !addedKeys.includes(usage))
  const canAddUserId = userIdTypes.length > 0 && !ownUserId
  const canAddGroupId = groupIdTypes.length > 0 && !ownGroupId
  const nothingToAdd =
    availableKeys.length === 0 && !canAddUserId && !canAddGroupId

  const addKey = (key: string) => {
    setPendingKeys((keys) => [...keys, key])
    setPicking(false)
  }
  const removeKey = (key: string) => {
    setPendingKeys((keys) => keys.filter((k) => k !== key))
    setValues(key, [])
  }

  if (!loadFailed && !isVisibilitySectionRelevant(types, restrictions)) {
    return null
  }

  const appliesTo = (
    entries: Array<{ typeId: string; typeName: string; field: string }>
  ) => {
    const missing = unreached(entries)
    const allMissing =
      missing.length > 0 &&
      missing.length === new Set(entries.map((e) => e.typeName)).size
    return (
      <>
        <ul className={styles.usedBy}>
          {entries.map((u) => (
            <li key={`${u.typeId}-${u.field}`}>
              <span className={styles.typeName}>{u.typeName}</span>{' '}
              <code className={styles.typeId}>{u.field}</code>
            </li>
          ))}
        </ul>
        {missing.length > 0 && (
          <Message
            severity="warn"
            text={t(
              allMissing
                ? `${T}.warnings.noAccessAll`
                : `${T}.warnings.noAccessSome`,
              { types: missing.join(', ') }
            )}
          />
        )}
      </>
    )
  }

  const userIdEntries = userIdTypes.flatMap((type) =>
    type.userIdFields.map((field) => ({
      typeId: type.id,
      typeName: type.name,
      field,
    }))
  )
  const groupIdEntries = groupIdTypes.flatMap((type) =>
    type.groupIdFields.map((field) => ({
      typeId: type.id,
      typeName: type.name,
      field,
    }))
  )

  const renderKey = (usage: RestrictionKeyUsage) => {
    const { key } = usage
    const values = keyed.get(key) ?? []
    const tenantValues = siteValues.filter((v) => !values.includes(v))
    const groupSiteValues = groupSites.filter((v) => !values.includes(v))
    const valueErrors = issues
      .filter((i) => i.code === 'valueInvalid' && i.key === key)
      .map((i) =>
        t(`${T}.errors.valueInvalid`, {
          value: i.code === 'valueInvalid' ? i.value : '',
        })
      )
      .join(' ')
    return (
      <div
        key={key}
        className={styles.keyRow}
        data-testid={`visibility-key-${key}`}
      >
        <div className={styles.cardHead}>
          <div className={styles.keyHead}>
            <span className={styles.typeName}>
              {t(`${T}.restrictionTitle`)}
            </span>
            <code className={styles.key}>{key}</code>
          </div>
          {canManage && (
            <SecondaryButton
              size="small"
              data-testid={`visibility-key-${key}-remove`}
              onClick={() => removeKey(key)}
            >
              {t(`${T}.remove`)}
            </SecondaryButton>
          )}
        </div>
        <span className={styles.muted}>
          {t(`${T}.appliesTo`, { count: usage.usedBy.length })}
        </span>
        {appliesTo(usage.usedBy)}
        {usage.usedBy.length === 0 && (
          <Message severity="warn" text={t(`${T}.warnings.unused`, { key })} />
        )}
        <Chips
          value={values}
          disabled={!canManage}
          addOnBlur
          separator=","
          placeholder={t(`${T}.valuesPlaceholder`)}
          data-testid={`visibility-key-${key}-values`}
          onChange={(e) => setValues(key, e.value)}
          error={valueErrors || undefined}
        />
        {canManage && (
          <div className={styles.suggestions}>
            {tenantValues.length > 0 && (
              <SuggestionRow
                label={t(
                  synced ? `${T}.suggestions.synced` : `${T}.suggestions.tenant`
                )}
                values={tenantValues}
                testId={`visibility-key-${key}-suggestion`}
                onPick={(v) => setValues(key, [...values, v])}
              />
            )}
            {groupSiteValues.length > 0 && (
              <SecondaryButton
                size="small"
                data-testid={`visibility-key-${key}-copy-sites`}
                onClick={() => setValues(key, [...values, ...groupSiteValues])}
              >
                {t(`${T}.suggestions.copyGroupSites`, {
                  values: groupSiteValues.join(', '),
                })}
              </SecondaryButton>
            )}
          </div>
        )}
        {!values.some(Boolean) && (
          <Message
            severity="warn"
            text={t(`${T}.warnings.bareScope`, { key })}
            data-testid={`visibility-key-${key}-no-value`}
          />
        )}
      </div>
    )
  }

  return (
    <SectionBox className={styles.section} name={t(`${T}.title`)}>
      <p className={styles.description}>{t(`${T}.description`)}</p>
      {loading && <p className={styles.muted}>{t(`${T}.loading`)}</p>}
      {loadFailed && (
        <Message
          severity="error"
          text={t(`${T}.errors.loadFailed`)}
          data-testid="visibility-load-error"
        />
      )}
      {!loading &&
        !loadFailed &&
        addedKeys.length === 0 &&
        unusedKeys.length === 0 &&
        !ownUserId &&
        !ownGroupId && <p className={styles.muted}>{t(`${T}.empty`)}</p>}
      {addedKeys.map(renderKey)}
      {unusedKeys.map(renderKey)}
      {ownUserId && (
        <div className={styles.keyRow} data-testid="visibility-user-id">
          <div className={styles.cardHead}>
            <span className={styles.typeName}>{t(`${T}.userId.title`)}</span>
            {canManage && (
              <SecondaryButton
                size="small"
                data-testid="visibility-user-id-remove"
                onClick={() => updateOwnUserId(false)}
              >
                {t(`${T}.remove`)}
              </SecondaryButton>
            )}
          </div>
          <span className={styles.muted}>{t(`${T}.userId.description`)}</span>
          {appliesTo(userIdEntries)}
        </div>
      )}
      {ownGroupId && (
        <div className={styles.keyRow} data-testid="visibility-group-id">
          <div className={styles.cardHead}>
            <span className={styles.typeName}>{t(`${T}.groupId.title`)}</span>
            {canManage && (
              <SecondaryButton
                size="small"
                data-testid="visibility-group-id-remove"
                onClick={() => updateOwnGroupId(false)}
              >
                {t(`${T}.remove`)}
              </SecondaryButton>
            )}
          </div>
          <span className={styles.muted}>
            {t(`${T}.groupId.description`, {
              id: groupId ?? t(`${T}.groupId.newGroup`),
            })}
          </span>
          {appliesTo(groupIdEntries)}
          {!groupIdUsable && (
            <Message severity="error" text={t(`${T}.errors.groupIdInvalid`)} />
          )}
        </div>
      )}
      {orphanTypes.map((type) => (
        <Message
          key={`orphan-${type.id}`}
          severity="warn"
          text={t(`${T}.warnings.orphan`, {
            type: type.name,
            keys: entryNames.join(', '),
          })}
          data-testid={`visibility-orphan-${type.id}`}
        />
      ))}
      {canManage && !loading && !nothingToAdd && (
        <div className={styles.addArea}>
          {!picking ? (
            <SecondaryButton
              data-testid="visibility-add"
              onClick={() => setPicking(true)}
            >
              + {t(`${T}.add`)}
            </SecondaryButton>
          ) : (
            <div className={styles.picker} data-testid="visibility-picker">
              <div className={styles.cardHead}>
                <span className={styles.typeName}>{t(`${T}.pickTitle`)}</span>
                <SecondaryButton
                  size="small"
                  data-testid="visibility-picker-cancel"
                  onClick={() => setPicking(false)}
                >
                  {t(`${T}.cancel`)}
                </SecondaryButton>
              </div>
              {availableKeys.map((usage) => (
                <button
                  key={usage.key}
                  type="button"
                  className={styles.option}
                  data-testid={`visibility-option-key-${usage.key}`}
                  onClick={() => addKey(usage.key)}
                >
                  <span className={styles.optionHead}>
                    <code className={styles.key}>{usage.key}</code>
                    <span className={styles.muted}>{t(`${T}.optionKey`)}</span>
                  </span>
                  <span className={styles.optionTypes}>
                    {t(`${T}.appliesTo`, { count: usage.usedBy.length })}{' '}
                    {usage.usedBy
                      .map((u) => `${u.typeName} (${u.field})`)
                      .join(', ')}
                  </span>
                </button>
              ))}
              {canAddUserId && (
                <button
                  type="button"
                  className={styles.option}
                  data-testid="visibility-option-user-id"
                  onClick={() => {
                    updateOwnUserId(true)
                    setPicking(false)
                  }}
                >
                  <span className={styles.optionHead}>
                    <span className={styles.typeName}>
                      {t(`${T}.userId.title`)}
                    </span>
                    <span className={styles.muted}>
                      {t(`${T}.optionUserId`)}
                    </span>
                  </span>
                  <span className={styles.optionTypes}>
                    {t(`${T}.appliesTo`, { count: userIdEntries.length })}{' '}
                    {userIdEntries
                      .map((u) => `${u.typeName} (${u.field})`)
                      .join(', ')}
                  </span>
                </button>
              )}
              {canAddGroupId && (
                <button
                  type="button"
                  className={styles.option}
                  disabled={!groupIdUsable}
                  data-testid="visibility-option-group-id"
                  onClick={() => {
                    updateOwnGroupId(true)
                    setPicking(false)
                  }}
                >
                  <span className={styles.optionHead}>
                    <span className={styles.typeName}>
                      {t(`${T}.groupId.title`)}
                    </span>
                    <span className={styles.muted}>
                      {groupIdUsable
                        ? t(`${T}.optionGroupId`)
                        : t(`${T}.groupId.invalid`)}
                    </span>
                  </span>
                  <span className={styles.optionTypes}>
                    {t(`${T}.appliesTo`, { count: groupIdEntries.length })}{' '}
                    {groupIdEntries
                      .map((u) => `${u.typeName} (${u.field})`)
                      .join(', ')}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {issues
        .filter((i) => i.code === 'keyInvalid')
        .map((i) => (
          <Message
            key={`keyInvalid-${i.code === 'keyInvalid' ? i.key : ''}`}
            severity="error"
            text={t(`${T}.errors.keyInvalid`, {
              key: i.code === 'keyInvalid' ? i.key : '',
            })}
          />
        ))}
      {issues.map((i) =>
        i.code === 'tooManyValues' ? (
          <Message
            key={i.code}
            severity="error"
            text={t(`${T}.errors.tooManyValues`, { count: i.count })}
          />
        ) : i.code === 'tooLong' ? (
          <Message
            key={`tooLong-${i.typeId}`}
            severity="error"
            text={t(`${T}.errors.tooLong`, {
              type: i.typeName,
              length: i.length,
              max: i.max,
            })}
          />
        ) : null
      )}
      <p className={styles.footnote}>{t(`${T}.footnote`)}</p>
    </SectionBox>
  )
}

const SuggestionRow = ({
  label,
  values,
  testId,
  onPick,
}: {
  label: string
  values: string[]
  testId: string
  onPick: (value: string) => void
}) => (
  <div className={styles.suggestionRow}>
    <span className={styles.muted}>{label}</span>
    {values.slice(0, 12).map((value) => (
      <button
        key={value}
        type="button"
        className={styles.suggestion}
        data-testid={`${testId}-${value}`}
        onClick={() => onPick(value)}
      >
        + {value}
      </button>
    ))}
  </div>
)

export default GroupVisibilitySection
