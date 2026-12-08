import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import en from './en'
import de from './de'
import i18n from './i18n'

const keyPaths = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) =>
        keyPaths(child, prefix ? `${prefix}.${key}` : key)
      )
    : [prefix]

describe('translations', () => {
  it('has every English key in German and the other way round', () => {
    expect(keyPaths(de).sort()).toEqual(keyPaths(en).sort())
  })

  it('has no empty string', () => {
    const values = [en, de].flatMap((bundle) =>
      keyPaths(bundle).map((path) =>
        path
          .split('.')
          .reduce<unknown>(
            (node, key) => (node as Record<string, unknown>)[key],
            bundle
          )
      )
    )
    expect(values.filter((value) => value === '')).toEqual([])
  })
})

describe('assigned site and duplicate account copy', () => {
  it('labels the owning site as the assigned site', () => {
    expect(en.customers.details.owningSite).toBe('Assigned site')
    expect(de.customers.details.owningSite).toBe('Zugeordnete Site')
    expect(en.customers.table.columns.siteCode).toBe('Assigned site')
    expect(de.customers.table.columns.siteCode).toBe('Zugeordnete Site')
  })

  it('renders the duplicate-account detail with the email', () => {
    expect(
      i18n.getFixedT('en')('contacts.toast.save.error.duplicateAccount', {
        email: 'cleo@example.com',
      })
    ).toBe('Duplicate account cleo@example.com')
    expect(
      i18n.getFixedT('de')('contacts.toast.save.error.duplicateAccount', {
        email: 'cleo@example.com',
      })
    ).toBe('Doppeltes Benutzerkonto cleo@example.com')
  })
})

describe('dependencies', () => {
  it('does not depend on primereact', () => {
    const pkg = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8')
    ) as Record<string, Record<string, string> | undefined>
    const names = [
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
    ]
    expect(names.filter((name) => name.startsWith('primereact'))).toEqual([])
  })
})
