import { describe, expect, it } from 'vitest'
import de from './de/usersAndGroups'
import en from './en/usersAndGroups'

const entries = (value: object, prefix = ''): string[] =>
  Object.entries(value).flatMap(([key, entry]) => {
    if (typeof entry !== 'string') return entries(entry, `${prefix}${key}.`)
    const placeholders = (entry.match(/{{[^}]+}}/g) ?? []).sort().join('')
    return [`${prefix}${key}${placeholders}`]
  })

describe('restriction texts', () => {
  it('have the same keys and placeholders in English and German', () => {
    expect(entries(de.groups.restrictions).sort()).toEqual(
      entries(en.groups.restrictions).sort()
    )
  })
})
