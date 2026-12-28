import type { ClipboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Chips, Dropdown } from '@emporix/component-library'
import type { RestrictionCondition } from '../../../models/CustomInstanceRestriction.model'
import {
  restrictionFieldRows,
  type FieldOption,
} from '../../../helpers/groups/restrictionFields.helpers'
import {
  addValues,
  conditionIssue,
} from '../../../helpers/groups/restrictions.helpers'
import { FieldRowContent, FieldValue } from './FieldLabels'
import styles from './GroupRestrictions.module.scss'

const T = 'usersAndGroups.groups.restrictions'
const OPERATORS = ['in', 'CURRENT_USER', 'THIS_GROUP'] as const

type ConditionRowProps = {
  readonly id: string
  /** Type, alternative and position: a condition has no key of its own. */
  readonly testIdSuffix: string
  readonly number: number
  readonly condition: RestrictionCondition
  readonly fields: FieldOption[]
  readonly readOnly: boolean
  /** A restriction keeps at least one condition. */
  readonly removable: boolean
  readonly onChange: (condition: RestrictionCondition) => void
  readonly onRemove: () => void
}

const ConditionRow = ({
  id,
  testIdSuffix,
  number,
  condition,
  fields,
  readOnly,
  removable,
  onChange,
  onRemove,
}: ConditionRowProps) => {
  const { t } = useTranslation()
  const { field } = condition
  const issue = conditionIssue(condition)
  const values = 'in' in condition ? condition.in : []
  const setValues = (next: string[]) => onChange({ field, in: next })
  const testId = (control: string) =>
    `groupRestrictions-${control}-${testIdSuffix}`
  const hidden = (text: string) => <span className={styles.srOnly}>{text}</span>

  // Chips splits a paste on commas, but a comma can be part of a value. Only
  // line breaks and tabs cannot, and the input would drop the line breaks.
  const pasteSeveral = (event: ClipboardEvent) => {
    event.stopPropagation()
    const text = event.clipboardData.getData('text')
    if (readOnly || !/[\r\n\t]/.test(text)) return
    event.preventDefault()
    setValues(addValues(values, [text]))
  }

  return (
    <div
      id={id}
      className={styles.row}
      role="group"
      aria-label={t(`${T}.condition`, { number })}
      tabIndex={-1}
    >
      <span className={styles.join}>
        {t(number === 1 ? `${T}.where` : `${T}.and`)}
      </span>
      <Dropdown
        className={styles.field}
        data-testid={testId('fieldSelect')}
        inputId={`${id}-field`}
        label={hidden(t(`${T}.field`))}
        filter
        disabled={readOnly}
        options={restrictionFieldRows(fields)}
        optionLabel="search"
        optionDisabled="heading"
        panelClassName={styles.fieldPanel}
        itemTemplate={(row) => <FieldRowContent row={row} />}
        valueTemplate={(row) => <FieldValue field={row?.field} />}
        value={field || null}
        onChange={(e) => {
          const next = String(e.value ?? '')
          if (next === field) return
          // values belong to the field they were entered for
          onChange(
            'in' in condition
              ? { field: next, in: [] }
              : { field: next, is: condition.is }
          )
        }}
      />
      <Dropdown
        className={styles.operator}
        data-testid={testId('comparisonSelect')}
        inputId={`${id}-operator`}
        label={hidden(t(`${T}.comparison`))}
        disabled={readOnly}
        options={OPERATORS.map((value) => ({
          value,
          label: t(`${T}.operators.${value}`),
        }))}
        value={'in' in condition ? 'in' : condition.is}
        onChange={(e) => {
          const next = e.value as (typeof OPERATORS)[number]
          if (next !== 'in') onChange({ field, is: next })
          else if (!('in' in condition)) onChange({ field, in: [] })
        }}
      />
      <div className={styles.values} onPasteCapture={pasteSeveral}>
        {'in' in condition && (
          <Chips
            data-testid={testId('values')}
            inputId={`${id}-values`}
            label={hidden(t(`${T}.values`))}
            placeholder={t(`${T}.valuesPlaceholder`)}
            separator=","
            addOnBlur
            disabled={readOnly}
            removeAriaLabel={t(`${T}.remove`)}
            value={values}
            onChange={(e) => {
              // only additions are normalised: a removal stays as it is
              setValues(
                e.value.length > values.length
                  ? addValues(values, e.value.slice(values.length))
                  : e.value
              )
            }}
          />
        )}
      </div>
      {!readOnly && (
        <button
          type="button"
          className={styles.removeCondition}
          data-testid={testId('removeConditionButton')}
          aria-label={t(`${T}.removeCondition`)}
          disabled={!removable}
          onClick={onRemove}
        >
          ×
        </button>
      )}
      {issue && !readOnly && (
        <p className={styles.error} role="alert">
          {t(`${T}.errors.${issue}`)}
        </p>
      )}
    </div>
  )
}

export default ConditionRow
