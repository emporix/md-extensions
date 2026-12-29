import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CustomEntity } from '@emporix/api-calls/next'
import type { RestrictionConflict } from '../../../helpers/groups/restrictions.helpers'
import { useCustomEntitiesApi } from '../../../hooks/api/customEntities'
import { useLocalizedValue } from '../../../hooks/useLocalizedValue'
import type { Group } from '../../../models/Groups.model'
import styles from './GroupRestrictions.module.scss'

const T = 'usersAndGroups.groups.restrictions.conflicts'

export interface RestrictionConflictItem {
  /** Whose groups these are, when the list is about several users. */
  user?: string
  conflicts: RestrictionConflict[]
}

/** One line per restricted group and type. */
const toLines = (conflicts: RestrictionConflict[]) => {
  const lines = new Map<string, RestrictionConflict[]>()
  for (const conflict of conflicts) {
    const key = `${conflict.restricted.id}|${conflict.type}`
    lines.set(key, [...(lines.get(key) ?? []), conflict])
  }
  return Array.from(lines)
}

const openIds = (conflict: RestrictionConflict) =>
  conflict.open.map((group) => group.id).join()

const RestrictionConflictList = ({
  items,
  unchecked = [],
}: {
  readonly items: RestrictionConflictItem[]
  /** The names of users whose groups could not be checked. */
  readonly unchecked?: string[]
}) => {
  const { t } = useTranslation()
  const { getAllCustomEntities } = useCustomEntitiesApi()
  const { getUiLangValue } = useLocalizedValue()
  const [types, setTypes] = useState<CustomEntity[]>([])
  const hasConflicts = items.some((item) => item.conflicts.length > 0)

  useEffect(() => {
    if (!hasConflicts) return
    let active = true
    getAllCustomEntities()
      .then((values) => {
        if (active) setTypes(values)
      })
      // the type ids are shown instead
      .catch((e: unknown) => console.error(e))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the api hook returns a new function on each render
  }, [hasConflicts])

  const groupName = (group: Group) =>
    group.name && Object.keys(group.name).length > 0
      ? getUiLangValue(group.name)
      : group.id
  const typeName = (type: string) => {
    const name = types.find((value) => value.id === type)?.name
    return name && Object.keys(name).length > 0 ? getUiLangValue(name) : type
  }
  const sentence = (
    conflict: RestrictionConflict,
    action: 'read' | 'manage' | 'both'
  ) =>
    t(`${T}.${action}`, {
      count: conflict.open.length,
      restricted: groupName(conflict.restricted),
      type: typeName(conflict.type),
      groups: conflict.open.map(groupName).join(', '),
    })
  // viewing and editing in one sentence when the same groups override both
  const text = ([first, second]: RestrictionConflict[]) => {
    if (!second) return sentence(first, first.action)
    return openIds(first) === openIds(second)
      ? sentence(first, 'both')
      : `${sentence(first, first.action)} ${sentence(second, second.action)}`
  }

  return (
    <div className={styles.conflicts}>
      {items.map((item, index) => (
        <div key={index}>
          {item.user && <strong>{item.user}</strong>}
          <ul>
            {toLines(item.conflicts).map(([key, conflicts]) => (
              <li key={key}>{text(conflicts)}</li>
            ))}
          </ul>
        </div>
      ))}
      {unchecked.length > 0 && (
        <p>
          {t(`${T}.unreadUsers`)}: {unchecked.join(', ')}
        </p>
      )}
    </div>
  )
}

export default RestrictionConflictList
