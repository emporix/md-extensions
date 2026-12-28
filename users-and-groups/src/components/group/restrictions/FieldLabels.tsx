import { useTranslation } from 'react-i18next'
import {
  fieldPath,
  type FieldOption,
  type FieldRow,
} from '../../../helpers/groups/restrictionFields.helpers'
import styles from './GroupRestrictions.module.scss'

const T = 'usersAndGroups.groups.restrictions'

const FieldName = ({ names }: { readonly names: string[] }) => (
  <>
    {names.length > 1 && (
      <span className={styles.fieldParents}>
        {`${names.slice(0, -1).join(' › ')} › `}
      </span>
    )}
    <span className={styles.fieldName}>{names[names.length - 1]}</span>
  </>
)

/** A line of the open field list. */
export const FieldRowContent = ({ row }: { readonly row: FieldRow }) => {
  if (!row.field) return <>{row.schemaName}</>
  const path = fieldPath(row.field)
  return (
    <span
      className={styles.fieldOption}
      data-testid={`groupRestrictions-fieldOption-${row.value}`}
    >
      <span>
        <FieldName names={row.field.names} />
      </span>
      {path && <span className={styles.fieldPath}>{path}</span>}
    </span>
  )
}

/** The chosen field in the closed control. */
export const FieldValue = ({ field }: { readonly field?: FieldOption }) => {
  const { t } = useTranslation()
  if (!field)
    return (
      <span className={styles.fieldPlaceholder}>{t(`${T}.chooseField`)}</span>
    )
  return (
    <span className={styles.fieldValue} title={fieldPath(field) || field.label}>
      <span className={styles.fieldLine}>
        <FieldName names={field.names} />
      </span>
      {field.schema && (
        <span className={`${styles.fieldLine} ${styles.fieldSchema}`}>
          {field.needsPath
            ? fieldPath(field)
            : t(`${T}.inSchema`, { schema: field.schema.name })}
        </span>
      )}
    </span>
  )
}
