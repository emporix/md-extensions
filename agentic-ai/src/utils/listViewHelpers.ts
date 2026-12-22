const collectSearchTexts = (value: unknown): string[] => {
  if (value === null || value === undefined) {
    return []
  }
  if (typeof value === 'string') {
    return [value]
  }
  if (typeof value === 'number') {
    return [String(value)]
  }
  if (Array.isArray(value)) {
    return value.flatMap(collectSearchTexts)
  }
  if (typeof value === 'object') {
    return Object.values(value).flatMap(collectSearchTexts)
  }
  return []
}

export const normalizeQuickSearchTerm = (term: string): string =>
  term.trim().toLowerCase()

/**
 * Case-insensitive "contains" over the given values. Strings, string arrays
 * (tags) and localized objects (every language) are searched.
 */
export const matchesQuickSearch = (
  values: readonly unknown[],
  term: string
): boolean => {
  const needle = normalizeQuickSearchTerm(term)
  if (!needle) {
    return true
  }
  return values.some((value) =>
    collectSearchTexts(value).some((text) =>
      text.toLowerCase().includes(needle)
    )
  )
}

export const filterByQuickSearch = <T>(
  items: readonly T[],
  term: string,
  getSearchValues: (item: T) => readonly unknown[]
): T[] => {
  if (!normalizeQuickSearchTerm(term)) {
    return [...items]
  }
  return items.filter((item) => matchesQuickSearch(getSearchValues(item), term))
}

const compareNames = (a: string, b: string): number =>
  a.toLowerCase().localeCompare(b.toLowerCase())

/**
 * Enabled entries first, then disabled ones, each group alphabetical by name.
 * Without `isEnabled` the list is sorted by name only.
 */
export const sortEnabledFirstByName = <T>(
  items: readonly T[],
  getName: (item: T) => string,
  isEnabled?: (item: T) => boolean
): T[] =>
  [...items].sort((a, b) => {
    if (isEnabled) {
      const enabledDiff = Number(!isEnabled(a)) - Number(!isEnabled(b))
      if (enabledDiff !== 0) {
        return enabledDiff
      }
    }
    return compareNames(getName(a) ?? '', getName(b) ?? '')
  })

const ACTION_ICON_REM = 1
const ACTION_GAP_REM = 0.75
const ACTION_CELL_PADDING_REM = 2
const ACTIONS_COLUMN_MIN_REM = 6.5

/**
 * Width of a list table's actions column. The tables use a fixed layout, so
 * the column needs an explicit width: enough for the row with the most icon
 * buttons, and never narrower than its header label.
 */
export const actionsColumnWidth = (actionCount: number): string => {
  const icons = Math.max(1, Math.floor(actionCount))
  const content =
    icons * ACTION_ICON_REM +
    (icons - 1) * ACTION_GAP_REM +
    ACTION_CELL_PADDING_REM
  return `${Math.max(ACTIONS_COLUMN_MIN_REM, content)}rem`
}
