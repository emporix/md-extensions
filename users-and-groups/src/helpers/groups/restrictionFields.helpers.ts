import {
  SchemaAttributeType,
  type Schema,
  type SchemaAttribute,
} from '@emporix/api-calls/next'
import type Localized from '../../models/Localized.model'
import { isValidFieldPath } from './restrictions.helpers'

export interface FieldOption {
  label: string
  value: string
}

type Localize = (name: Localized | undefined, fallback: string) => string

const textAttributes = (
  attributes: SchemaAttribute[] | undefined,
  localize: Localize
): { keys: string[]; names: string[] }[] =>
  (attributes ?? []).flatMap((attribute) => {
    const name = localize(attribute.name, attribute.key)
    // a localized text or object is a map per language, which never equals one value
    if (attribute.metadata?.localized) return []
    if (
      attribute.type === SchemaAttributeType.TEXT ||
      attribute.type === SchemaAttributeType.ENUM
    ) {
      return [{ keys: [attribute.key], names: [name] }]
    }
    if (attribute.type !== SchemaAttributeType.OBJECT) return []
    return textAttributes(attribute.attributes, localize).map((child) => ({
      keys: [attribute.key, ...child.keys],
      names: [name, ...child.names],
    }))
  })

/**
 * The text and enum fields of a type's schemas. Instances keep a mixin under the schema
 * id, so a field's path is `mixins.<schema id>.<attribute keys>`.
 */
export const restrictionFieldOptions = (
  schemas: Schema[],
  localize: Localize
): FieldOption[] => {
  const fields = schemas.flatMap((schema) =>
    textAttributes(schema.attributes, localize).map(({ keys, names }) => ({
      label: names.join(' / '),
      value: `mixins.${schema.id}.${keys.join('.')}`,
      schema: localize(schema.name, schema.id),
    }))
  )
  const offered = fields.filter((field) => isValidFieldPath(field.value))
  return offered.map(({ label, value, schema }) => ({
    value,
    label: offered.some((o) => o.label === label && o.value !== value)
      ? `${label} (${schema})`
      : label,
  }))
}
