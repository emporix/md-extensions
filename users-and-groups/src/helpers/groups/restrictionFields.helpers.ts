import {
  SchemaAttributeType,
  type Schema,
  type SchemaAttribute,
} from '@emporix/api-calls/next'
import type Localized from '../../models/Localized.model'
import { isValidFieldPath } from './restrictions.helpers'

export interface FieldOption {
  value: string
  /** The attribute names from the schema's top level down to the field. */
  names: string[]
  /** Names the field in running text. */
  label: string
  /** Set when another field has the same names in a schema of the same name. */
  needsPath?: boolean
  /** Missing for a stored field the schemas do not offer. */
  schema?: { id: string; name: string }
}

/** A line of the field list: a field, or the heading of its schema. */
export type FieldRow = {
  value: string
  /** The text the list's filter looks at. */
  search: string
  heading: boolean
  field?: FieldOption
  schemaName?: string
}

const SEPARATOR = ' › '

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

/** The field's place in the instance, starting with the schema id. */
export const fieldPath = (field: FieldOption): string =>
  field.schema ? field.value.replace(/^mixins\./, '') : ''

/**
 * The text and enum fields of a type's schemas. Instances keep a mixin under the schema
 * id, so a field's path is `mixins.<schema id>.<attribute keys>`.
 */
export const restrictionFieldOptions = (
  schemas: Schema[],
  localize: Localize
): FieldOption[] => {
  const offered = schemas
    .flatMap((schema) =>
      textAttributes(schema.attributes, localize).map(({ keys, names }) => ({
        value: `mixins.${schema.id}.${keys.join('.')}`,
        names,
        label: names.join(SEPARATOR),
        schema: { id: schema.id, name: localize(schema.name, schema.id) },
      }))
    )
    .filter((field) => isValidFieldPath(field.value))
  const isShared = ({ value, label }: FieldOption, fields: FieldOption[]) =>
    fields.some(
      (other) =>
        other.value !== value &&
        other.label.toLowerCase() === label.toLowerCase()
    )
  const withSchema = offered.map((field) =>
    isShared(field, offered)
      ? { ...field, label: `${field.label} (${field.schema.name})` }
      : field
  )
  return withSchema.map((field) =>
    isShared(field, withSchema)
      ? {
          ...field,
          label: `${field.names.join(SEPARATOR)} (${fieldPath(field)})`,
          needsPath: true,
        }
      : field
  )
}

/**
 * The fields with a heading before each schema's first one. The dropdown filters every
 * line by its own text, so a heading carries the texts of its fields: it stays as long as
 * one of them does. Line breaks keep a search from matching across two fields.
 */
export const restrictionFieldRows = (fields: FieldOption[]): FieldRow[] => {
  const rows = fields.map((field) => ({
    value: field.value,
    search: [
      field.names.join(SEPARATOR),
      field.schema?.name,
      fieldPath(field) || field.value,
    ]
      .filter(Boolean)
      .join('\n'),
    heading: false,
    field,
  }))
  const schemas = new Map(
    fields.flatMap(({ schema }) => (schema ? [[schema.id, schema.name]] : []))
  )
  return [
    // a heading would claim these fields for its schema, so they come first
    ...rows.filter((row) => !row.field.schema),
    ...Array.from(schemas, ([id, schemaName]) => {
      const own = rows.filter((row) => row.field.schema?.id === id)
      return [
        {
          value: `schema:${id}`,
          search: own.map((row) => row.search).join('\n'),
          heading: true,
          schemaName,
        },
        ...own,
      ]
    }).flat(),
  ]
}
