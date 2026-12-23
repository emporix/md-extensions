import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { InputText } from '@emporix/component-library'
import { isValidTypeId } from '../../../helpers/groups/restrictions.helpers'
import styles from './GroupRestrictions.module.scss'

const T = 'usersAndGroups.groups.restrictions'

export type TypeChoice = {
  readonly id: string
  readonly name: string
  readonly access: string
}

type TypePickerProps = {
  /** Types without a restriction on this group. */
  readonly types: TypeChoice[]
  readonly hasTypes: boolean
  readonly onPick: (typeId: string) => void
  readonly onCancel: () => void
}

const TypePicker = ({ types, hasTypes, onPick, onCancel }: TypePickerProps) => {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const wanted = query.trim().toLowerCase()
  const found = types.filter((type) =>
    `${type.name} ${type.id}`.toLowerCase().includes(wanted)
  )

  return (
    <section
      className={`${styles.card} ${styles.picker}`}
      aria-label={t(`${T}.picker.title`)}
    >
      <div className={styles.cardHead}>
        <h3 className={styles.cardTitle}>{t(`${T}.picker.title`)}</h3>
        <button
          type="button"
          className={styles.link}
          data-testid="groupRestrictions-typeCancelButton"
          onClick={onCancel}
        >
          {t(`${T}.picker.cancel`)}
        </button>
      </div>
      <InputText
        data-testid="groupRestrictions-typeSearch"
        aria-label={t(`${T}.picker.search`)}
        placeholder={t(`${T}.picker.search`)}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoFocus
      />
      <ul className={styles.choices}>
        {found.map((type) => (
          <li key={type.id}>
            <button
              type="button"
              className={styles.choice}
              data-testid={`groupRestrictions-typeItem-${type.id}`}
              disabled={!isValidTypeId(type.id)}
              onClick={() => onPick(type.id)}
            >
              <span className={styles.choiceName}>{type.name}</span>
              <span className={styles.muted}>{type.id}</span>
              <span className={styles.muted}>
                {isValidTypeId(type.id)
                  ? type.access
                  : t(`${T}.picker.invalidId`)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 && (
        <p className={styles.muted}>
          {t(hasTypes ? `${T}.picker.noMatch` : `${T}.picker.noTypes`)}
        </p>
      )}
      <p className={styles.muted}>{t(`${T}.picker.footer`)}</p>
    </section>
  )
}

export default TypePicker
