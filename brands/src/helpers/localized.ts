import type Localized from '../models/Localized.model'

export type LocalizedInput = Localized | string | null | undefined

/**
 * Converts all keys of a Localized object to lowercase.
 * For example: { en: 'test', 'de-AT': 'test2' } becomes { en: 'test', 'de-at': 'test2' }.
 * Returns string, null, or undefined unchanged when input is not an object.
 */
export function localizedKeysToLowerCase(
  input: LocalizedInput
): LocalizedInput {
  if (input === undefined || input === null) {
    return input
  }
  if (typeof input === 'string') {
    return input
  }
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key.toLowerCase(), value])
  ) as Localized
}

/**
 * Case-insensitive lookup of a localized entry by language code (MD
 * `findLocalizedEntry`, COP-6374).
 *
 * Language codes are matched ignoring case, so a `de-AT` content language
 * resolves a `de-at` key and vice versa. The stored value and its original
 * key casing are returned unchanged.
 *
 * Returns undefined when the input is not an object or no key matches.
 */
export function findLocalizedEntry(
  input: LocalizedInput,
  lang: string
): [string, string] | undefined {
  if (input === undefined || input === null || typeof input === 'string') {
    return undefined
  }
  const target = lang.toLowerCase()
  return Object.entries(input).find(([key]) => key.toLowerCase() === target)
}

/** True when at least one language has non-blank text (MD `hasLocalizedValue`). */
export const hasLocalizedValue = (value?: Localized): boolean =>
  Object.values(value ?? {}).some((text) => text.trim() !== '')

/** Localized map columns a list sorts and filters by one language. */
const LOCALIZED_FIELDS = ['localizedName', 'localizedSlug']

/**
 * BCP-47 casing only: `de-at` → `de-AT`, `zh-hant-tw` → `zh-Hant-TW`. Unlike
 * `Intl.getCanonicalLocales` it keeps the code itself, so a deprecated code
 * (`iw`, not `he`) still matches the key the service stores.
 */
const canonicalLanguage = (lang: string): string => {
  let inExtension = false
  return lang
    .split('-')
    .map((subtag, index) => {
      inExtension = inExtension || subtag.length === 1
      if (index === 0 || inExtension) return subtag.toLowerCase()
      if (subtag.length === 2) return subtag.toUpperCase()
      if (subtag.length === 4) {
        return subtag[0].toUpperCase() + subtag.slice(1).toLowerCase()
      }
      return subtag.toLowerCase()
    })
    .join('-')
}

/**
 * The list query with its localized sort field and filters narrowed to the
 * content language, as `localizedName.de-AT` (COP-7332, COP-7488). The
 * Category Service does not order by a whole localized map
 * (`sort=localizedName:ASC`), and a filter on the whole map matches a value in
 * any language, also one the list does not show. The language path is
 * case-sensitive while the service stores BCP-47 keys; the host passes the
 * content language as the tenant configuration spells it (`de-at`). A query
 * without a localized sort or filter is returned as it is, so it stays the
 * same object.
 */
export const withContentLanguage = <
  T extends {
    sortField?: string | null
    filters?: Record<string, unknown> | null
  },
>(
  query: T,
  contentLanguage: string | undefined
): T => {
  const { sortField, filters } = query
  const sortsLocalized = !!sortField && LOCALIZED_FIELDS.includes(sortField)
  const filtersLocalized = Object.keys(filters ?? {}).some((field) =>
    LOCALIZED_FIELDS.includes(field)
  )
  if (!contentLanguage || (!sortsLocalized && !filtersLocalized)) {
    return query
  }
  const narrow = (field: string): string =>
    LOCALIZED_FIELDS.includes(field)
      ? `${field}.${canonicalLanguage(contentLanguage)}`
      : field
  return {
    ...query,
    ...(sortField && sortsLocalized ? { sortField: narrow(sortField) } : {}),
    ...(filters && filtersLocalized
      ? {
          filters: Object.fromEntries(
            Object.entries(filters).map(([field, filter]) => [
              narrow(field),
              filter,
            ])
          ),
        }
      : {}),
  }
}
