import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import type { CustomInstanceRestriction } from '../../../models/CustomInstanceRestriction.model'
import { conditionIssue } from '../../../helpers/groups/restrictions.helpers'
import styles from './GroupRestrictions.module.scss'

const T = 'usersAndGroups.groups.restrictions.sentence'

type RestrictionSentenceProps = {
  readonly restriction: CustomInstanceRestriction
  readonly typeName: string
  readonly fieldLabel: (field: string) => string
}

const RestrictionSentence = ({
  restriction,
  typeName,
  fieldLabel,
}: RestrictionSentenceProps) => {
  const { t } = useTranslation()
  const complete = restriction.anyOf.every((alternative) =>
    alternative.allOf.every((c) => !conditionIssue(c))
  )
  if (!complete)
    return <p className={styles.sentence}>{t(`${T}.incomplete`)}</p>

  return (
    <p className={styles.sentence}>
      {t(`${T}.start`, { type: typeName })}
      {restriction.anyOf.map((alternative, i) => (
        <Fragment key={i}>
          {i > 0 && t(`${T}.orWhere`)}
          {alternative.allOf.map((condition, j) => (
            <Fragment key={j}>
              {j > 0 && ` ${t(`${T}.and`)}`}
              {` ${fieldLabel(condition.field)} ${t(`${T}.is`)} `}
              {'in' in condition ? (
                condition.in.map((value, k) => (
                  <Fragment key={k}>
                    {k > 0 &&
                      (k === condition.in.length - 1
                        ? ` ${t(`${T}.or`)} `
                        : ', ')}
                    <strong>{value}</strong>
                  </Fragment>
                ))
              ) : (
                <strong>{t(`${T}.${condition.is}`)}</strong>
              )}
            </Fragment>
          ))}
        </Fragment>
      ))}
      .
    </p>
  )
}

export default RestrictionSentence
