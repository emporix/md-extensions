import { describe, expect, it } from 'vitest'
import { localizedKeysToLowerCase, withContentLanguage } from './localized'

describe('localizedKeysToLowerCase', () => {
  it('returns undefined and null unchanged', () => {
    expect(localizedKeysToLowerCase(undefined)).toBeUndefined()
    expect(localizedKeysToLowerCase(null)).toBeNull()
  })

  it('returns strings unchanged', () => {
    expect(localizedKeysToLowerCase('plain text')).toBe('plain text')
  })

  it('lowercases locale keys including region subtags', () => {
    expect(
      localizedKeysToLowerCase({
        en: 'English',
        'de-AT': 'Austrian German',
      })
    ).toEqual({
      en: 'English',
      'de-at': 'Austrian German',
    })
  })
})

describe('withContentLanguage', () => {
  const nameFilter = { value: 'sch', matchMode: 'contains' }
  const otherFilter = { value: 'x', matchMode: 'contains' }

  it('narrows the localized sort and filter to the content language in canonical casing', () => {
    expect(
      withContentLanguage(
        {
          sortField: 'localizedSlug',
          filters: { localizedName: nameFilter, code: otherFilter },
        },
        'de-at'
      )
    ).toEqual({
      sortField: 'localizedSlug.de-AT',
      filters: { 'localizedName.de-AT': nameFilter, code: otherFilter },
    })
  })

  it('keeps a plain content language code as it is', () => {
    expect(
      withContentLanguage({ sortField: 'localizedSlug' }, 'en').sortField
    ).toBe('localizedSlug.en')
  })

  it('changes the casing of the code only, never the code itself', () => {
    expect(
      withContentLanguage({ sortField: 'localizedName' }, 'iw').sortField
    ).toBe('localizedName.iw')
    expect(
      withContentLanguage({ sortField: 'localizedName' }, 'zh-hant-tw')
        .sortField
    ).toBe('localizedName.zh-Hant-TW')
  })

  it('returns the same query when there is nothing to narrow', () => {
    const plain = { sortField: 'code', filters: { code: otherFilter } }
    const localized = {
      sortField: 'localizedSlug',
      filters: { localizedName: nameFilter },
    }

    expect(withContentLanguage(plain, 'de-at')).toBe(plain)
    expect(withContentLanguage(localized, undefined)).toBe(localized)
  })
})
