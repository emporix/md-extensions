import { describe, expect, it } from 'vitest'
import {
  createLabelForm,
  OverlayPositions,
  toLabelPayload,
  type Label,
  toLabelMixinPayload,
} from './Label.model'

describe('createLabelForm', () => {
  it('returns empty fields when no label is given (add mode)', () => {
    expect(createLabelForm()).toEqual({
      name: '',
      description: '',
      overlay: { position: undefined },
    })
  })

  it('maps an existing label onto the editable fields', () => {
    const label: Label = {
      id: 'sale',
      name: 'Sale',
      description: '<p>Discounted</p>',
      image: 'https://example.test/sale.png',
      overlay: { position: OverlayPositions.TOP_RIGHT },
    }

    expect(createLabelForm(label)).toEqual({
      name: 'Sale',
      description: '<p>Discounted</p>',
      overlay: { position: OverlayPositions.TOP_RIGHT },
    })
  })

  it('keeps the NONE overlay position instead of treating 0 as empty', () => {
    const form = createLabelForm({
      id: 'sale',
      name: 'Sale',
      overlay: { position: OverlayPositions.NONE },
    })

    expect(form.overlay.position).toBe(OverlayPositions.NONE)
  })

  it('falls back to empty strings for missing fields', () => {
    expect(createLabelForm({ id: 'sale' })).toEqual({
      name: '',
      description: '',
      overlay: { position: undefined },
    })
  })

  it('omits non-editable fields so they cannot be submitted as form values', () => {
    const form = createLabelForm({
      id: 'sale',
      name: 'Sale',
      image: 'https://example.test/sale.png',
      cloudinaryUrl: 'https://cloudinary.test/sale.png',
    })

    expect(form).not.toHaveProperty('id')
    expect(form).not.toHaveProperty('image')
    expect(form).not.toHaveProperty('cloudinaryUrl')
  })
})

describe('toLabelPayload', () => {
  const loaded: Label = {
    id: 'sale',
    name: 'Sale',
    description: '<p>Old</p>',
    overlay: { position: OverlayPositions.TOP_LEFT },
    metadata: {
      createdAt: 'c',
      modifiedAt: 'm',
      version: 2,
      mixins: { aiProvenance: 'https://example.test/ai-provenance.json' },
    },
    mixins: { aiProvenance: { source: 'ai', model: 'm1' } },
  }

  it('puts the edited fields on top of the loaded label', () => {
    expect(
      toLabelPayload(loaded, {
        name: 'Sale 2',
        description: '<p>New</p>',
        overlay: { position: OverlayPositions.BOTTOM_RIGHT },
      })
    ).toEqual({
      ...loaded,
      name: 'Sale 2',
      description: '<p>New</p>',
      overlay: { position: OverlayPositions.BOTTOM_RIGHT },
    })
  })

  it('keeps the loaded mixins and metadata.mixins unchanged', () => {
    const payload = toLabelPayload(loaded, createLabelForm(loaded))

    expect(payload.mixins).toEqual(loaded.mixins)
    expect(payload.metadata?.mixins).toEqual(loaded.metadata?.mixins)
  })

  it('sends an unset overlay position as an empty object', () => {
    const payload = toLabelPayload(undefined, {
      ...createLabelForm(),
      name: 'N',
      description: 'D',
    })

    expect(payload.overlay).toEqual({})
  })
})

describe('toLabelMixinPayload', () => {
  const loaded = {
    id: 'sale',
    name: 'Sale',
    overlay: { position: OverlayPositions.TOP_LEFT },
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
    const payload = toLabelMixinPayload(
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
    const payload = toLabelMixinPayload(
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

  it('adds a mixin the label did not have yet', () => {
    const payload = toLabelMixinPayload(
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

  it('does not change the loaded label', () => {
    const before = structuredClone(loaded)
    toLabelMixinPayload(
      loaded,
      'erp',
      { code: 'S-2' },
      'https://x.test/erp_v2.json'
    )

    expect(loaded).toEqual(before)
  })
})
