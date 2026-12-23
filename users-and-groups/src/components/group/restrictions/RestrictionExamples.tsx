import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dropdown } from '@emporix/component-library'
import type { CustomInstance } from '@emporix/api-calls/next'
import type { CustomInstanceRestriction } from '../../../models/CustomInstanceRestriction.model'
import type { User } from '../../../models/User.model'
import {
  getFieldValue,
  matchesRestriction,
} from '../../../helpers/groups/restrictions.helpers'
import { useIamApi } from '../../../hooks/api/iam'
import { useCustomInstancesApi } from '../../../hooks/api/customInstances'
import styles from './GroupRestrictions.module.scss'

const T = 'usersAndGroups.groups.restrictions.examples'

type RestrictionExamplesProps = {
  readonly restriction: CustomInstanceRestriction
  readonly groupId: string
  readonly fieldLabel: (field: string) => string
}

const userName = (user: User) =>
  `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || user.id

const cellText = (value: unknown) => {
  if (value === undefined || value === null) return '—'
  return typeof value === 'string' ? value : JSON.stringify(value)
}

/** Real instances of the type, and which of them a member would see. */
const RestrictionExamples = ({
  restriction,
  groupId,
  fieldLabel,
}: RestrictionExamplesProps) => {
  const { t } = useTranslation()
  const { getExampleInstances } = useCustomInstancesApi()
  const { getGroupUsers, getAllUsers } = useIamApi()
  const [instances, setInstances] = useState<CustomInstance[]>()
  const [members, setMembers] = useState<User[]>([])
  const [memberId, setMemberId] = useState<string>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [loaded, assignments, users] = await Promise.all([
          getExampleInstances(restriction.type),
          getGroupUsers(groupId),
          getAllUsers(),
        ])
        if (!active) return
        const ids = new Set(assignments.map((a) => a.userId))
        const found = users.values.filter((user) => ids.has(user.id))
        setMembers(found)
        setMemberId(found[0]?.id)
        setInstances(loaded)
      } catch (e) {
        console.error(e)
        if (active) setFailed(true)
      }
    }
    void load()
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the api hooks return new functions on each render
  }, [restriction.type, groupId])

  if (failed) return <p className={styles.error}>{t(`${T}.failed`)}</p>
  if (!instances) {
    return (
      <p className={styles.muted}>
        {t('usersAndGroups.groups.restrictions.loading')}
      </p>
    )
  }
  if (instances.length === 0) {
    return <p className={styles.muted}>{t(`${T}.none`)}</p>
  }

  const fields = Array.from(
    new Set(
      restriction.anyOf
        .flatMap((a) => a.allOf.map((c) => c.field))
        .filter(Boolean)
    )
  )
  const rows = instances.map((instance) => ({
    instance,
    visible: matchesRestriction(restriction, instance.mixins, {
      userId: memberId ?? null,
      groupId,
    }),
  }))

  return (
    <div className={styles.examples}>
      <div className={styles.cardHead}>
        <strong>
          {t(`${T}.count`, {
            visible: rows.filter((row) => row.visible).length,
            total: rows.length,
          })}
        </strong>
        {members.length > 0 ? (
          <Dropdown
            data-testid={`groupRestrictions-exampleMemberSelect-${restriction.type}`}
            label={t(`${T}.member`)}
            inputId={`examples-${restriction.type}`}
            options={members.map((user) => ({
              value: user.id,
              label: userName(user),
            }))}
            value={memberId}
            onChange={(e) => setMemberId(String(e.value))}
          />
        ) : (
          <span className={styles.muted}>{t(`${T}.noMember`)}</span>
        )}
      </div>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t(`${T}.id`)}</th>
              {fields.map((field) => (
                <th key={field} scope="col">
                  {fieldLabel(field)}
                </th>
              ))}
              <th scope="col">{t(`${T}.sees`)}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ instance, visible }) => (
              <tr key={instance.id}>
                <td>{instance.id}</td>
                {fields.map((field) => (
                  <td key={field}>
                    {cellText(getFieldValue(instance.mixins, field))}
                  </td>
                ))}
                <td>{t(visible ? `${T}.yes` : `${T}.no`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.muted}>{t(`${T}.note`)}</p>
    </div>
  )
}

export default RestrictionExamples
