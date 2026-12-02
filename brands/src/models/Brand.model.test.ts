import { describe, expect, it } from 'vitest'
import {
  createBrandForm,
  toBrandMixinPayload,
  toBrandPayload,
  type Brand,
} from './Brand.model'

describe('createBrandForm', () => {
  it('returns empty fields when no brand is given (add mode)', () => {
    expect(createBrandForm()).toEqual({ name: '', description: '' })
  })

  it('maps an existing brand onto the editable fields', () => {
    const brand: Brand = {
      id: 'acme',
      name: 'Acme',
      description: '<p>Outdoor equipment</p>',
      image: 'https://example.test/acme.png',
    }

    expect(createBrandForm(brand)).toEqual({
      name: 'Acme',
      description: '<p>Outdoor equipment</p>',
    })
  })

  it('falls back to empty strings for missing fields', () => {
    expect(createBrandForm({ id: 'acme' })).toEqual({
      name: '',
      description: '',
    })
  })

  it('omits non-editable fields so they cannot be submitted as form values', () => {
    const form = createBrandForm({
      id: 'acme',
      name: 'Acme',
      image: 'https://example.test/acme.png',
      cloudinaryUrl: 'https://cloudinary.test/acme.png',
    })

    expect(form).not.toHaveProperty('id')
    expect(form).not.toHaveProperty('image')
    expect(form).not.toHaveProperty('cloudinaryUrl')
  })
})

describe('toBrandPayload', () => {
  const loaded: Brand = {
    id: 'acme',
    name: 'Acme',
    description: '<p>Old</p>',
    metadata: {
      createdAt: 'c',
      modifiedAt: 'm',
      version: 2,
      mixins: { aiProvenance: 'https://example.test/ai-provenance.json' },
    },
    mixins: { aiProvenance: { source: 'ai', model: 'm1' } },
  }

  it('puts the edited fields on top of the loaded brand', () => {
    expect(
      toBrandPayload(loaded, { name: 'Acme 2', description: '<p>New</p>' })
    ).toEqual({ ...loaded, name: 'Acme 2', description: '<p>New</p>' })
  })

  it('keeps the loaded mixins and metadata.mixins unchanged', () => {
    const payload = toBrandPayload(loaded, {
      name: 'Acme 2',
      description: '<p>New</p>',
    })

    expect(payload.mixins).toEqual(loaded.mixins)
    expect(payload.metadata?.mixins).toEqual(loaded.metadata?.mixins)
  })

  it('has only the form fields for a new brand', () => {
    expect(toBrandPayload(undefined, { name: 'N', description: 'D' })).toEqual({
      name: 'N',
      description: 'D',
    })
  })
})

describe('toBrandMixinPayload', () => {
  const loaded = {
    id: 'acme',
    name: 'Acme',
    description: '<p>Old</p>',
    metadata: {
      createdAt: '2026-01-01T00:00:00.000Z',
      modifiedAt: '2026-05-01T00:00:00.000Z',
      version: 3,
      mixins: {
        erp: 'https://x.test/erp_v1.json',
        provenance: 'https://x.test/provenance.json',
      },
    },
    mixins: {
      erp: { code: 'S-1', note: 'old note' },
      provenance: { entries: [{ agent: 'a' }] },
    },
  }

  it('replaces one mixin as a whole and sets its schema URL', () => {
    const payload = toBrandMixinPayload(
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
    const payload = toBrandMixinPayload(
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

  it('adds a mixin the brand did not have yet', () => {
    const payload = toBrandMixinPayload(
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

  it('does not change the loaded brand', () => {
    const before = structuredClone(loaded)
    toBrandMixinPayload(
      loaded,
      'erp',
      { code: 'S-2' },
      'https://x.test/erp_v2.json'
    )

    expect(loaded).toEqual(before)
  })
})
