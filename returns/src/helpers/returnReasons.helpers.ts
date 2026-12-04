import { isObject } from './utils'
import type Localized from '../models/Localized.model'
import type { ReturnReason } from '../models/Returns.model'

/** Tenant configuration key that holds the reason list the screens offer. */
export const RETURN_REASONS_CONFIG_KEY = 'return_reasons'

// A type alias, not an interface: CL `Dropdown` options must be assignable to
// `Record<string, unknown>`, which an interface without an index signature is not.
export type ReasonOption = {
  label: string
  value: string
}

const toName = (name: unknown): ReturnReason['name'] => {
  if (typeof name === 'string') {
    return name
  }
  if (!isObject(name)) {
    return undefined
  }
  const texts = Object.entries(name).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string'
  )
  return texts.length > 0 ? Object.fromEntries(texts) : undefined
}

// The Configuration API keeps some JSON values as strings (`project_lang`, for
// one), so a list may arrive as the JSON text of that list.
const fromJsonText = (value: unknown): unknown => {
  if (typeof value !== 'string') {
    return value
  }
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

/**
 * Reads the configured value: a list of `{ code, name }` entries, or a JSON
 * string holding that list, in the order the dropdown shows them. Entries
 * without a code are skipped, and a repeated code keeps its first entry. Any
 * other value means there is no list.
 */
export const parseReturnReasons = (value: unknown): ReturnReason[] => {
  const list = fromJsonText(value)
  if (!Array.isArray(list)) {
    return []
  }
  const reasons: ReturnReason[] = []
  const codes = new Set<string>()
  for (const entry of list) {
    if (!isObject(entry) || typeof entry.code !== 'string') {
      continue
    }
    const { code } = entry
    if (code.trim() === '' || codes.has(code)) {
      continue
    }
    codes.add(code)
    const name = toName(entry.name)
    reasons.push(name === undefined ? { code } : { code, name })
  }
  return reasons
}

const nameIn = (name: Localized, language: string): string | undefined => {
  const wanted = language.toLowerCase()
  return Object.entries(name).find(
    ([key, text]) => key.toLowerCase() === wanted && text.trim() !== ''
  )?.[1]
}

/** The reason's name in the UI language, else English, else its first name, else its code. */
export const resolveReasonName = (
  reason: ReturnReason,
  language: string
): string => {
  const { code, name } = reason
  if (typeof name === 'string') {
    return name.trim() === '' ? code : name
  }
  if (!name) {
    return code
  }
  return (
    nameIn(name, language) ??
    nameIn(name, 'en') ??
    Object.values(name).find((text) => text.trim() !== '') ??
    code
  )
}

/** The code, followed by the name when the two differ: `DAMAGED - Damaged item`. */
export const reasonLabel = (reason: ReturnReason, language: string): string => {
  const name = resolveReasonName(reason, language)
  return name === reason.code ? name : `${reason.code} - ${name}`
}

/**
 * Dropdown options in the configured order. A current code that is not on the
 * list becomes an option of its own, so a stored code stays visible and is
 * kept on save.
 */
export const toReasonOptions = (
  reasons: readonly ReturnReason[],
  language: string,
  currentCode?: string
): ReasonOption[] => {
  const options = reasons.map((reason) => ({
    label: reasonLabel(reason, language),
    value: reason.code,
  }))
  if (currentCode && !reasons.some((reason) => reason.code === currentCode)) {
    return [...options, { label: currentCode, value: currentCode }]
  }
  return options
}

/** Read-only text for a stored code: its option text when listed, else the code itself. */
export const describeReasonCode = (
  reasons: readonly ReturnReason[],
  code: string | undefined,
  language: string
): string => {
  if (!code) {
    return ''
  }
  const reason = reasons.find((entry) => entry.code === code)
  return reason ? reasonLabel(reason, language) : code
}
