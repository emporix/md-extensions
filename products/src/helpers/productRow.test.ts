import { describe, expect, it } from 'vitest'
import { ProductType, type Product } from '../models/Category.model'
import { formatCurrency, mapProductToProductRow } from './productRow'

const product = (overrides: Partial<Product> = {}): Product =>
  ({
    id: 'p-1',
    code: 'SHOE-1',
    name: { en: 'Shoe', de: 'Schuh' },
    productType: ProductType.basic,
    media: [],
    mixins: { general: { color: 'red' } },
    metadata: { createdAt: '2026-12-01T10:00:00Z' },
    vendor: { id: 'v-1', name: 'Vendor A' },
    ...overrides,
  }) as unknown as Product

describe('formatCurrency', () => {
  it('formats a price with its currency', () => {
    expect(formatCurrency('EUR', 12.5)).toBe('€12.50')
  })

  it('shows -- without a currency, without a value or for an unknown currency', () => {
    expect(formatCurrency('', 12)).toBe('--')
    expect(formatCurrency('EUR', undefined)).toBe('--')
    expect(formatCurrency('NOPE', 12)).toBe('--')
  })
})

describe('mapProductToProductRow', () => {
  it('builds the row the products table shows', () => {
    expect(mapProductToProductRow(product(), 12.5, 'EUR')).toEqual({
      id: 'p-1',
      ref: { localizedName: { en: 'Shoe', de: 'Schuh' }, id: 'p-1' },
      code: 'SHOE-1',
      productType: ProductType.basic,
      imageUrl: null,
      name: 'Shoe',
      price: '€12.50',
      mixins: { general: { color: 'red' } },
      metadata: { createdAt: '2026-12-01T10:00:00Z' },
      vendorName: 'Vendor A',
    })
  })

  it('takes the first image and skips other media', () => {
    const row = mapProductToProductRow(
      product({
        media: [
          {
            id: 'm-1',
            url: 'https://cdn/doc.pdf',
            contentType: 'application/pdf',
          },
          { id: 'm-2', url: 'https://cdn/shoe.jpg', contentType: 'image/jpeg' },
        ] as unknown as Product['media'],
      }),
      0,
      'EUR'
    )

    expect(row.imageUrl).toBe('https://cdn/shoe.jpg')
  })

  it('counts a medium without a content type as an image', () => {
    const row = mapProductToProductRow(
      product({ media: [{ id: 'm-1', url: 'https://cdn/a.png' }] }),
      0,
      'EUR'
    )

    expect(row.imageUrl).toBe('https://cdn/a.png')
  })

  it('names a product without a name -', () => {
    const row = mapProductToProductRow(
      product({ name: undefined as unknown as Product['name'] }),
      0,
      ''
    )

    expect(row.name).toBe('-')
    expect(row.price).toBe('--')
  })
})
