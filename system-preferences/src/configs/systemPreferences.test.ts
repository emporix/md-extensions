import { describe, expect, it } from 'vitest'
import { SYSTEM_PREFERENCES } from './systemPreferences'
import en from '../translations/en/systemPreferences'
import de from '../translations/de/systemPreferences'

const entryOf = (key: string) => {
  const entry = SYSTEM_PREFERENCES.find((preference) => preference.key === key)
  if (!entry) throw new Error(`no preference ${key}`)
  return entry
}

const translate = (bundle: unknown, path: string) =>
  path
    .split('.')
    .slice(1)
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      bundle
    )

describe('system preferences list', () => {
  it('lists every MD preference once, in MD order', () => {
    const keys = SYSTEM_PREFERENCES.map((preference) => preference.key)
    expect(keys).toHaveLength(34)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys[0]).toBe('openAiApiToken')
    expect(keys.at(-1)).toBe('webhookNotificationEmails')
  })

  it('gives every enum its options, and any default is one of them', () => {
    for (const preference of SYSTEM_PREFERENCES.filter(
      (p) => p.type === 'ENUM'
    )) {
      expect(preference.options?.length).toBeGreaterThan(0)
      if (preference.defaultValue !== undefined) {
        expect(preference.options).toContain(preference.defaultValue)
      }
    }
  })

  it('stores only the OpenAI token as a secured secret', () => {
    expect(
      SYSTEM_PREFERENCES.filter((p) => p.secured).map((p) => p.key)
    ).toEqual(['openAiApiToken'])
    expect(entryOf('openAiApiToken').type).toBe('PASSWORD')
  })

  it.each([
    ['en', en],
    ['de', de],
  ])(
    'has a %s name for every preference and a text for every description',
    (_, bundle) => {
      for (const preference of SYSTEM_PREFERENCES) {
        expect(translate(bundle, preference.nameKey)).toBeTruthy()
        if (preference.descriptionKey) {
          expect(translate(bundle, preference.descriptionKey)).toBeTruthy()
        }
      }
    }
  )
})

describe('deleteAvailabilitiesOnSiteDeletion system preference', () => {
  const KEY = 'deleteAvailabilitiesOnSiteDeletion'

  it('lists the boolean setting as off by default', () => {
    expect(entryOf(KEY)).toEqual({
      key: KEY,
      nameKey: `systemPreferences.preferences.${KEY}.name`,
      type: 'BOOLEAN',
      defaultValue: 'false',
      descriptionKey: `systemPreferences.preferences.${KEY}.description`,
    })
  })

  it('has the English name and description', () => {
    expect(en.preferences[KEY].name).toBe(
      'Delete availabilities when a site is deleted'
    )
    expect(en.preferences[KEY].description).toBe(
      "When this is on, deleting a site removes that site's product availabilities. When this is off, those availabilities stay."
    )
  })

  it('has the German name and description', () => {
    expect(de.preferences[KEY].name).toBe(
      'Verfügbarkeiten löschen, wenn eine Site gelöscht wird'
    )
    expect(de.preferences[KEY].description).toBe(
      'Wenn dies aktiv ist, entfernt das Löschen einer Site die Produktverfügbarkeiten dieser Site. Wenn dies aus ist, bleiben diese Verfügbarkeiten erhalten.'
    )
  })
})

describe('customerAccountScope system preference', () => {
  const KEY = 'customerAccountScope'

  it('lists the setting after customerActiveOnCreation as a TENANT or SITE choice that defaults to TENANT', () => {
    const keys = SYSTEM_PREFERENCES.map((preference) => preference.key)
    expect(keys.indexOf(KEY)).toBe(keys.indexOf('customerActiveOnCreation') + 1)
    expect(entryOf(KEY)).toEqual({
      key: KEY,
      nameKey: `systemPreferences.preferences.${KEY}.name`,
      type: 'ENUM',
      options: ['TENANT', 'SITE'],
      defaultValue: 'TENANT',
      descriptionKey: `systemPreferences.preferences.${KEY}.description`,
    })
  })

  it('has the English name and description', () => {
    expect(en.preferences[KEY].name).toBe('Customer account scope')
    expect(en.preferences[KEY].description).toBe(
      'TENANT: a customer email address belongs to one customer in the whole tenant. SITE: the same email address can belong to a separate customer on each site, and each customer belongs to the site it was created for. Changing the scope on a tenant that already has customers stops those customers from logging in.'
    )
  })

  it('has the German name and description', () => {
    expect(de.preferences[KEY].name).toBe('Geltungsbereich des Kundenkontos')
    expect(de.preferences[KEY].description).toBe(
      'TENANT: Eine E-Mail-Adresse gehört zu genau einem Kunden im gesamten Mandanten. SITE: Dieselbe E-Mail-Adresse kann auf jeder Site zu einem eigenen Kunden gehören, und jeder Kunde gehört zu der Site, für die er angelegt wurde. Wenn Sie den Geltungsbereich bei einem Mandanten mit bestehenden Kunden ändern, können sich diese Kunden nicht mehr anmelden.'
    )
  })
})

describe('webhook system preferences', () => {
  it('lists the failure threshold as a number that defaults to 100', () => {
    const entry = entryOf('webhookFailureThreshold')

    expect(entry.type).toBe('NUMBER')
    expect(entry.defaultValue).toBe('100')
    expect(entry.nameKey).toBe(
      'systemPreferences.preferences.webhookFailureThreshold.name'
    )
    expect(entry.descriptionKey).toBe(
      'systemPreferences.preferences.webhookFailureThreshold.description'
    )
  })

  it('lists the notification emails as a list without a default', () => {
    const entry = entryOf('webhookNotificationEmails')

    expect(entry.type).toBe('LIST')
    expect(entry).not.toHaveProperty('defaultValue')
    expect(entry.nameKey).toBe(
      'systemPreferences.preferences.webhookNotificationEmails.name'
    )
    expect(entry.descriptionKey).toBe(
      'systemPreferences.preferences.webhookNotificationEmails.description'
    )
  })

  it.each([
    ['en', en],
    ['de', de],
  ])('has %s names and descriptions', (_, translations) => {
    for (const key of [
      'webhookFailureThreshold',
      'webhookNotificationEmails',
    ] as const) {
      expect(translations.preferences[key].name).toBeTruthy()
      expect(translations.preferences[key].description).toBeTruthy()
    }
  })
})

describe('indexing_indexedProducts system preference', () => {
  const KEY = 'indexing_indexedProducts'

  it('lists the enum after the site-aware strategy, with three options, no default and not secured', () => {
    const keys = SYSTEM_PREFERENCES.map((preference) => preference.key)
    expect(keys.indexOf(KEY)).toBe(
      keys.indexOf('indexing_siteAwareFieldsStrategy') + 1
    )
    expect(entryOf(KEY)).toEqual({
      key: KEY,
      nameKey: 'systemPreferences.preferences.indexingIndexedProducts.name',
      descriptionKey:
        'systemPreferences.preferences.indexingIndexedProducts.description',
      type: 'ENUM',
      options: ['ALL', 'DEFAULT_SITE', 'VISIBLE'],
    })
  })

  it('has the English name and description', () => {
    expect(en.preferences.indexingIndexedProducts.name).toBe(
      'Products kept in search indexes'
    )
    expect(en.preferences.indexingIndexedProducts.description).toBe(
      'Which sites skip the published, price and availability checks. ALL: no site is checked; unpublished, unpriced and unavailable products stay indexed and the storefront filters them. DEFAULT_SITE: only the default site keeps every product; other sites keep only products that pass the checks. VISIBLE: every site keeps only products that pass the checks. When not set, Battery Included uses ALL and Algolia, webhooks and the AI assistant use DEFAULT_SITE. Changes apply within about 10 minutes, to each product on its next update or reindex.'
    )
  })

  it('has the German name and description', () => {
    expect(de.preferences.indexingIndexedProducts.name).toBe(
      'In Suchindizes behaltene Produkte'
    )
    expect(de.preferences.indexingIndexedProducts.description).toBe(
      'Welche Sites die Prüfungen auf Veröffentlichung, Preis und Verfügbarkeit überspringen. ALL: keine Site wird geprüft; unveröffentlichte Produkte und Produkte ohne Preis oder Verfügbarkeit bleiben im Index, der Storefront filtert sie. DEFAULT_SITE: nur die Standard-Site behält alle Produkte; andere Sites behalten nur Produkte, die die Prüfungen bestehen. VISIBLE: jede Site behält nur Produkte, die die Prüfungen bestehen. Ohne Wert nutzt Battery Included ALL, Algolia, Webhooks und der KI-Assistent nutzen DEFAULT_SITE. Änderungen gelten nach etwa 10 Minuten, für jedes Produkt bei seiner nächsten Aktualisierung oder Neuindizierung.'
    )
  })
})
