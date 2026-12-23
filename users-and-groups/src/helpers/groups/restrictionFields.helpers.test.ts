import { describe, expect, it } from 'vitest'
import type { Schema } from '@emporix/api-calls/next'
import { restrictionFieldOptions } from './restrictionFields.helpers'

const attribute = (key: string, type: string, extra = {}) => ({
  key,
  name: { en: `${key} label` },
  type,
  metadata: {},
  ...extra,
})

const localize = (name: { en?: string } | undefined, fallback: string) =>
  name?.en ?? fallback

const options = (schemas: unknown[]) =>
  restrictionFieldOptions(schemas as Schema[], localize)

describe('fields a restriction can use', () => {
  it('offers text fields, nested ones too, under the schema id', () => {
    expect(
      options([
        {
          id: 'poInvoice',
          name: { en: 'PO' },
          attributes: [
            attribute('companyCode', 'TEXT'),
            attribute('header', 'OBJECT', {
              attributes: [attribute('vendor', 'TEXT')],
            }),
          ],
        },
      ])
    ).toEqual([
      { label: 'companyCode label', value: 'mixins.poInvoice.companyCode' },
      {
        label: 'header label / vendor label',
        value: 'mixins.poInvoice.header.vendor',
      },
    ])
  })

  it('offers single enum fields, which hold a plain string', () => {
    expect(
      options([
        {
          id: 's',
          attributes: [
            attribute('status', 'ENUM', { values: [{ value: 'OPEN' }] }),
            attribute('many', 'ARRAY', { arrayType: { type: 'ENUM' } }),
          ],
        },
      ])
    ).toEqual([{ label: 'status label', value: 'mixins.s.status' }])
  })

  it('leaves out numbers, localized texts, lists and keys a path cannot hold', () => {
    expect(
      options([
        {
          id: 's',
          attributes: [
            attribute('n', 'NUMBER'),
            attribute('l', 'TEXT', { metadata: { localized: true } }),
            attribute('a', 'ARRAY', {
              arrayType: { type: 'TEXT' },
              attributes: [attribute('inner', 'TEXT')],
            }),
            attribute('translated', 'OBJECT', {
              metadata: { localized: true },
              attributes: [attribute('inner', 'TEXT')],
            }),
            attribute('with space', 'TEXT'),
          ],
        },
        { id: 'no-attributes' },
      ])
    ).toEqual([])
  })

  it('names the schema when two fields have the same label', () => {
    expect(
      options([
        {
          id: 'a',
          name: { en: 'Header' },
          attributes: [attribute('c', 'TEXT')],
        },
        { id: 'b', attributes: [attribute('c', 'TEXT')] },
      ]).map((option) => option.label)
    ).toEqual(['c label (Header)', 'c label (b)'])
  })
})
