import { describe, expect, it } from 'vitest'
import {
  createCatalogForm,
  hasName,
  publishedToLabel,
  toCatalogPayload,
  type Catalog,
  toCatalogMixinPayload,
} from './Catalog.model'
import {
  filterVisibleCatalogColumns,
  type CatalogColumn,
} from '../hooks/useCatalogsTableColumns'

const loaded = {
  id: 'summer',
  code: 'summer-code',
  name: { en: 'Summer' },
  description: {},
  status: 'visible',
  categoryIds: ['cat-1'],
  publishedSites: ['main'],
  visibility: { visible: true, from: '2026-06-01T08:00:00.000Z', to: '' },
  metadata: { version: 3, createdAt: 'c', updatedAt: 'u' },
} as Catalog

describe('catalog form', () => {
  it('starts a new catalog not visible and without dates', () => {
    expect(createCatalogForm()).toEqual({
      id: '',
      name: {},
      description: {},
      categoryIds: [],
      publishedSites: [],
      visibleFrom: null,
      visibleTo: null,
      visible: false,
    })
  })

  it('treats an empty stored date as no date', () => {
    const form = createCatalogForm(loaded)
    expect(form.visibleFrom).toBe('2026-06-01T08:00:00.000Z')
    expect(form.visibleTo).toBeNull()
  })

  it('needs a name in at least one language', () => {
    expect(hasName(undefined)).toBe(false)
    expect(hasName({ en: ' ', de: '' })).toBe(false)
    expect(hasName({ en: '', de: 'Sommer' })).toBe(true)
  })
})

describe('catalog payload', () => {
  it('keeps the loaded fields the form does not edit and leaves out empty dates', () => {
    const payload = toCatalogPayload(createCatalogForm(loaded), loaded)

    expect(payload).toEqual({
      ...loaded,
      visibility: { visible: true, from: '2026-06-01T08:00:00.000Z' },
    })
  })

  it('sends the loaded mixins and metadata.mixins back unchanged', () => {
    const withMixins = {
      ...loaded,
      mixins: { aiProvenance: { source: 'ai', model: 'm1' } },
      metadata: {
        ...loaded.metadata,
        mixins: { aiProvenance: 'https://example.test/ai-provenance.json' },
      },
    } as Catalog
    const form = { ...createCatalogForm(withMixins), name: { en: 'Edited' } }

    const payload = toCatalogPayload(form, withMixins)

    expect(payload.name).toEqual({ en: 'Edited' })
    expect(payload.mixins).toEqual(withMixins.mixins)
    expect(payload.metadata.mixins).toEqual(withMixins.metadata.mixins)
  })

  it('takes the id of a new catalog from the form, trimmed, or leaves it out', () => {
    const form = { ...createCatalogForm(), name: { en: 'New' } }

    expect(toCatalogPayload({ ...form, id: ' new ' }).id).toBe('new')
    expect(toCatalogPayload(form)).not.toHaveProperty('id')
  })
})

describe('published to', () => {
  const count = (size: number) => `${size} site(s)`

  it('shows one code, a count for several, and a dash for none', () => {
    expect(publishedToLabel(['main'], count)).toBe('main')
    expect(publishedToLabel(['main', 'de'], count)).toBe('2 site(s)')
    expect(publishedToLabel([], count)).toBe('-')
    expect(publishedToLabel(undefined, count)).toBe('-')
  })
})

describe('column visibility', () => {
  const columns = [
    { key: 'status', field: 'status' },
    { key: 'name', field: 'name' },
    { key: 'lastPublished', field: 'metadata.updatedAt' },
  ] as CatalogColumn[]

  it('shows every column when nothing is saved as visible', () => {
    expect(
      filterVisibleCatalogColumns(columns, []).map((c) => c.field)
    ).toEqual(['status', 'name', 'metadata.updatedAt'])
  })

  it('shows only the columns whose MD key is saved as visible', () => {
    const shown = filterVisibleCatalogColumns(columns, ['lastPublished'])
    expect(shown.map((c) => c.field)).toEqual(['metadata.updatedAt'])
    expect(shown[0]).not.toHaveProperty('key')
  })
})

describe('toCatalogMixinPayload', () => {
  const loaded = {
    id: 'summer',
    code: 'summer-code',
    name: { en: 'Summer' },
    metadata: {
      version: 3,
      createdAt: '2026-01-01T00:00:00.000Z',
      mixins: {
        erp: 'https://x.test/erp_v1.json',
        provenance: 'https://x.test/provenance.json',
      },
    },
    mixins: {
      erp: { code: 'S-1', note: 'old note' },
      provenance: { entries: [{ agent: 'a' }] },
    },
  } as unknown as Catalog & { mixins: Record<string, Record<string, unknown>> }

  it('replaces one mixin as a whole and sets its schema URL', () => {
    const payload = toCatalogMixinPayload(
      loaded,
      'erp',
      { code: 'S-2' },
      'https://x.test/erp_v2.json'
    )

    expect(payload.mixins).toEqual({
      erp: { code: 'S-2' },
      provenance: { entries: [{ agent: 'a' }] },
    })
    expect(payload.metadata?.mixins).toEqual({
      erp: 'https://x.test/erp_v2.json',
      provenance: 'https://x.test/provenance.json',
    })
  })

  it('keeps every other field, the version included', () => {
    const payload = toCatalogMixinPayload(
      loaded,
      'erp',
      { code: 'S-2' },
      'https://x.test/erp_v2.json'
    )
    const withoutMixins = (value: typeof payload) => ({
      ...value,
      mixins: undefined,
      metadata: { ...value.metadata, mixins: undefined },
    })

    expect(withoutMixins(payload)).toEqual(withoutMixins(loaded))
  })

  it('adds a mixin the catalog did not have yet', () => {
    const payload = toCatalogMixinPayload(
      loaded,
      'seo',
      { title: 'T' },
      'https://x.test/seo_v1.json'
    )

    expect(payload.mixins?.seo).toEqual({ title: 'T' })
    expect(payload.mixins?.erp).toEqual(loaded.mixins.erp)
    expect(payload.metadata?.mixins).toMatchObject({
      seo: 'https://x.test/seo_v1.json',
      erp: 'https://x.test/erp_v1.json',
    })
  })

  it('does not change the loaded catalog', () => {
    const before = structuredClone(loaded)
    toCatalogMixinPayload(
      loaded,
      'erp',
      { code: 'S-2' },
      'https://x.test/erp_v2.json'
    )

    expect(loaded).toEqual(before)
  })
})
