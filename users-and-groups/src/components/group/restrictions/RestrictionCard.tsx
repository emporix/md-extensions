import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dropdown, SecondaryButton } from '@emporix/component-library'
import type { Schema } from '@emporix/api-calls/next'
import type {
  CustomInstanceRestriction,
  RestrictionAlternative,
  RestrictionCondition,
} from '../../../models/CustomInstanceRestriction.model'
import {
  isEditableRestriction,
  newCondition,
  MAX_ALTERNATIVES,
  MAX_CONDITIONS,
  restrictionIssue,
  type TypeAccess,
} from '../../../helpers/groups/restrictions.helpers'
import {
  restrictionFieldOptions,
  type FieldOption,
} from '../../../helpers/groups/restrictionFields.helpers'
import { getApiErrorStatus } from '../../../helpers/api'
import { useSchemaApi } from '../../../hooks/api/schema'
import { useLocalizedValue } from '../../../hooks/useLocalizedValue'
import ConditionRow from './ConditionRow'
import RestrictionSentence from './RestrictionSentence'
import RestrictionExamples from './RestrictionExamples'
import { useFocusRequest } from './useFocusRequest'
import styles from './GroupRestrictions.module.scss'

const T = 'usersAndGroups.groups.restrictions'

export type CopySource = {
  readonly groupId: string
  readonly name: string
  readonly restriction: CustomInstanceRestriction
}

type RestrictionCardProps = {
  readonly id: string
  /** A stored entry; it may have a form this screen cannot edit. */
  readonly restriction: CustomInstanceRestriction
  readonly typeName: string
  /** Unknown without the right to read access controls. */
  readonly access: TypeAccess | undefined
  readonly groupId: string
  readonly readOnly: boolean
  readonly copySources: CopySource[]
  readonly onChange: (restriction: CustomInstanceRestriction) => void
  readonly onRemove: () => void
}

type SchemaState = {
  readonly status: 'loading' | 'ready' | 'failed' | 'forbidden'
  readonly schemas: Schema[]
}

const RestrictionCard = ({
  id,
  restriction,
  typeName,
  access,
  groupId,
  readOnly,
  copySources,
  onChange,
  onRemove,
}: RestrictionCardProps) => {
  const { t } = useTranslation()
  const { getSchemasOfType } = useSchemaApi()
  const { getUiLangValue } = useLocalizedValue()
  const focus = useFocusRequest()
  const [schemaState, setSchemaState] = useState<SchemaState>({
    status: 'loading',
    schemas: [],
  })
  const [attempt, setAttempt] = useState(0)
  const [showExamples, setShowExamples] = useState(false)
  /** Rows are keyed by position, so a removal must not keep their typed text. */
  const [revision, setRevision] = useState(0)
  const editable = isEditableRestriction(restriction)

  useEffect(() => {
    if (!editable) return
    let active = true
    setSchemaState({ status: 'loading', schemas: [] })
    getSchemasOfType(restriction.type)
      .then((schemas) => {
        if (active) setSchemaState({ status: 'ready', schemas })
      })
      .catch((e: unknown) => {
        console.error(e)
        const status = getApiErrorStatus(e)
        if (!active) return
        setSchemaState({
          status: status === 401 || status === 403 ? 'forbidden' : 'failed',
          schemas: [],
        })
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the api hook returns a new function on each render
  }, [restriction.type, editable, attempt])

  const locked = readOnly || schemaState.status === 'forbidden'

  const testId = (control: string) =>
    `groupRestrictions-${control}-${restriction.type}`

  const head = (
    <div className={styles.cardHead}>
      <div className={styles.cardName}>
        <h3 className={styles.cardTitle}>{typeName}</h3>
        <span className={styles.muted}>{restriction.type}</span>
        <span className={styles.muted}>
          {t(`${T}.access.label`, {
            access: t(`${T}.access.${access ?? 'unknown'}`),
          })}
        </span>
      </div>
      {!locked && editable && (
        <SecondaryButton
          size="small"
          data-testid={testId('removeButton')}
          aria-label={t(`${T}.removeLabel`, { type: typeName })}
          onClick={onRemove}
        >
          {t(`${T}.remove`)}
        </SecondaryButton>
      )}
    </div>
  )

  if (!editable) {
    return (
      <section id={id} className={styles.card} aria-label={typeName}>
        {head}
        <p className={styles.warning}>{t(`${T}.unsupported`)}</p>
        <pre className={styles.raw}>{JSON.stringify(restriction, null, 2)}</pre>
      </section>
    )
  }

  const { anyOf } = restriction
  const offered = restrictionFieldOptions(
    schemaState.schemas,
    (name, fallback) =>
      name && Object.keys(name).length > 0 ? getUiLangValue(name) : fallback
  )
  // a stored field stays selectable and visible, offered or not
  const stored = Array.from(
    new Set(anyOf.flatMap((a) => a.allOf.map((c) => c.field)))
  ).filter((field) => field && !offered.some((o) => o.value === field))
  const fields: FieldOption[] = [
    ...offered,
    ...stored.map((field) => {
      const label =
        schemaState.status === 'ready' ? t(`${T}.notOffered`, { field }) : field
      return { value: field, names: [label], label }
    }),
  ]
  const fieldLabel = (field: string) =>
    offered.find((option) => option.value === field)?.label ?? field

  const rowId = (a: number, c: number) => `${id}-${a}-${c}`
  const addConditionId = (a: number) => `${id}-add-${a}`
  const addAlternativeId = `${id}-add-alternative`
  const conditionCount = anyOf.reduce((sum, a) => sum + a.allOf.length, 0)
  const issue = restrictionIssue(restriction)

  const setAlternatives = (next: RestrictionAlternative[]) =>
    onChange({ ...restriction, anyOf: next })
  const setConditions = (a: number, allOf: RestrictionCondition[]) =>
    setAlternatives(anyOf.map((alt, i) => (i === a ? { allOf } : alt)))

  const removeCondition = (a: number, c: number) => {
    const allOf = anyOf[a].allOf.filter((_, i) => i !== c)
    setRevision((value) => value + 1)
    if (allOf.length === 0) {
      setAlternatives(anyOf.filter((_, i) => i !== a))
      focus(addAlternativeId)
    } else {
      setConditions(a, allOf)
      focus(addConditionId(a))
    }
  }

  return (
    <section
      id={id}
      className={styles.card}
      aria-label={typeName}
      tabIndex={-1}
    >
      {head}
      {access === 'none' && (
        <p className={styles.warning}>{t(`${T}.noAccess`)}</p>
      )}
      {schemaState.status === 'forbidden' && !readOnly && (
        <p className={styles.warning}>{t(`${T}.noPermission`)}</p>
      )}
      {schemaState.status === 'failed' && (
        <p className={styles.error}>
          {t(`${T}.fieldsFailed`)}{' '}
          <button
            type="button"
            className={styles.link}
            data-testid={testId('retryFieldsButton')}
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t(`${T}.retry`)}
          </button>
        </p>
      )}
      {schemaState.status === 'ready' && offered.length === 0 && (
        <p className={styles.warning}>{t(`${T}.noFields`)}</p>
      )}
      {anyOf.map((alternative, a) => (
        <div key={`${revision}-${a}`}>
          {a > 0 && <p className={styles.or}>{t(`${T}.or`)}</p>}
          <div
            className={styles.alternative}
            role="group"
            aria-label={t(`${T}.alternative`, { number: a + 1 })}
          >
            {alternative.allOf.map((condition, c) => (
              <ConditionRow
                key={c}
                id={rowId(a, c)}
                testIdSuffix={`${restriction.type}-${a + 1}-${c + 1}`}
                number={c + 1}
                condition={condition}
                fields={fields}
                readOnly={locked}
                removable={conditionCount > 1}
                onChange={(next) =>
                  setConditions(
                    a,
                    alternative.allOf.map((old, i) => (i === c ? next : old))
                  )
                }
                onRemove={() => removeCondition(a, c)}
              />
            ))}
            {!locked && (
              <button
                type="button"
                id={addConditionId(a)}
                className={styles.link}
                data-testid={`${testId('addConditionButton')}-${a + 1}`}
                disabled={alternative.allOf.length >= MAX_CONDITIONS}
                onClick={() => {
                  setConditions(a, [...alternative.allOf, newCondition()])
                  focus(rowId(a, alternative.allOf.length))
                }}
              >
                {t(`${T}.addCondition`)}
              </button>
            )}
          </div>
        </div>
      ))}
      {!locked && (
        <div className={styles.cardHead}>
          <button
            type="button"
            id={addAlternativeId}
            className={styles.secondary}
            data-testid={testId('addAlternativeButton')}
            disabled={anyOf.length >= MAX_ALTERNATIVES}
            onClick={() => {
              setAlternatives([...anyOf, { allOf: [newCondition()] }])
              focus(rowId(anyOf.length, 0))
            }}
          >
            {t(`${T}.addAlternative`)}
          </button>
          {copySources.length > 0 && (
            <Dropdown
              className={styles.copy}
              data-testid={testId('copySelect')}
              inputId={`${id}-copy`}
              label={<span className={styles.srOnly}>{t(`${T}.copy`)}</span>}
              placeholder={t(`${T}.copy`)}
              options={copySources.map((source) => ({
                value: source.groupId,
                label: source.name,
              }))}
              value={null}
              onChange={(e) => {
                const source = copySources.find((s) => s.groupId === e.value)
                if (!source) return
                setRevision((value) => value + 1)
                setAlternatives(structuredClone(source.restriction.anyOf))
              }}
            />
          )}
        </div>
      )}
      {issue && (
        <p className={styles.error} role="alert">
          {t(`${T}.errors.${issue}`)}
        </p>
      )}
      <RestrictionSentence
        restriction={restriction}
        typeName={typeName}
        fieldLabel={fieldLabel}
      />
      <p className={styles.muted}>{t(`${T}.hint`)}</p>
      <button
        type="button"
        className={styles.link}
        data-testid={testId('examplesButton')}
        aria-expanded={showExamples}
        onClick={() => setShowExamples((value) => !value)}
      >
        {t(showExamples ? `${T}.examples.hide` : `${T}.examples.show`)}
      </button>
      {showExamples && (
        <RestrictionExamples
          restriction={restriction}
          groupId={groupId}
          fieldLabel={fieldLabel}
        />
      )}
    </section>
  )
}

export default RestrictionCard
