import { useCallback } from 'react'
import type Localized from '../models/Localized.model'
import { useConfiguration } from '../context/ConfigurationProvider'
import { useTranslation } from 'react-i18next'
import { useDashboardContext } from '../context/Dashboard.context.tsx'
import { findLocalizedEntry } from '../helpers/localized'

export type LocalizedInput = Localized | string | undefined

export const useLocalizedValue = () => {
  const { languages } = useConfiguration()
  const { contentLanguage } = useDashboardContext()
  const { i18n } = useTranslation()

  // The value in the content language, or `--` (COP-7488): no other language
  // stands in for it, so a list shows the language it filters and sorts by.
  // The host passes the content language as the tenant configuration spells
  // it (`de-at`) while the services store BCP-47 keys (`de-AT`), so the key is
  // matched ignoring case (MD COP-6374).
  const getContentLangValue = useCallback(
    (val: LocalizedInput) => {
      if (!val) {
        return '--'
      }
      if (typeof val === 'string') {
        return val
      }
      if (!contentLanguage) {
        return '--'
      }
      return findLocalizedEntry(val, contentLanguage)?.[1] || '--'
    },
    [contentLanguage]
  )

  const getUiLangValue = useCallback(
    (val: Localized | string | undefined) => {
      if (val && typeof val === 'string') {
        return val
      } else if (val && Object.keys(val).includes(i18n.language)) {
        return (val as Localized)[i18n.language]
      } else if (val && Object.keys(val).length > 0) {
        return (val as Localized)[Object.keys(val)[0]]
      } else {
        return '--'
      }
    },
    [i18n.language]
  )

  const getUiLangValueWithoutFallback = useCallback(
    (val: Localized | string | undefined) => {
      if (val && typeof val === 'string') {
        return val
      } else if (val && Object.keys(val).includes(i18n.language)) {
        return (val as Localized)[i18n.language]
      } else {
        return '--'
      }
    },
    [i18n.language]
  )

  const createEmptyLocalized = useCallback(() => {
    const emptyLocalized = {} as Localized
    if (languages && languages.length > 0) {
      languages.forEach((lang) => (emptyLocalized[lang.id] = ''))
    }
    return emptyLocalized
  }, [languages])

  return {
    getContentLangValue,
    getUiLangValue,
    getUiLangValueWithoutFallback,
    createEmptyLocalized,
    contentLanguage,
  }
}
