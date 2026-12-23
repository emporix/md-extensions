import { describe, expect, it } from 'vitest'
import type { Schema } from '@emporix/api-calls/next'
import {
  fieldPath,
  restrictionFieldOptions,
  restrictionFieldRows,
} from './restrictionFields.helpers'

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
      {
        label: 'companyCode label',
        names: ['companyCode label'],
        value: 'mixins.poInvoice.companyCode',
        schema: { id: 'poInvoice', name: 'PO' },
      },
      {
        label: 'header label › vendor label',
        names: ['header label', 'vendor label'],
        value: 'mixins.poInvoice.header.vendor',
        schema: { id: 'poInvoice', name: 'PO' },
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
      ]).map((option) => option.value)
    ).toEqual(['mixins.s.status'])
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

  it('names the schema when two fields have the same label, whatever the case', () => {
    expect(
      options([
        {
          id: 'a',
          name: { en: 'Header' },
          attributes: [attribute('c', 'TEXT')],
        },
        {
          id: 'b',
          attributes: [attribute('c', 'TEXT', { name: { en: 'C Label' } })],
        },
      ]).map((option) => option.label)
    ).toEqual(['c label (Header)', 'C Label (b)'])
  })

  it('shows the path when the schema name does not tell two fields apart', () => {
    const name = { en: 'Status' }
    expect(
      options([
        {
          id: 'a',
          name: { en: 'Process' },
          attributes: [
            attribute('s1', 'TEXT', { name }),
            attribute('s2', 'TEXT', { name }),
          ],
        },
        {
          id: 'b',
          name: { en: 'Header' },
          attributes: [attribute('s', 'TEXT', { name })],
        },
      ]).map(({ label, needsPath }) => [label, !!needsPath])
    ).toEqual([
      ['Status (a.s1)', true],
      ['Status (a.s2)', true],
      ['Status (Header)', false],
    ])
  })
})

describe('lines of the field list', () => {
  const metadata = {
    id: 'documentMetadata',
    name: { en: 'Document metadata' },
    attributes: [attribute('status', 'TEXT'), attribute('mediaId', 'TEXT')],
  }
  const process = {
    id: 'process',
    name: { en: 'Process' },
    attributes: [
      attribute('sapWriteback', 'OBJECT', {
        attributes: [attribute('status', 'ENUM')],
      }),
    ],
  }
  const stored = { value: 'mixins.old.x', names: ['old'], label: 'old' }
  const rows = restrictionFieldRows([...options([metadata, process]), stored])
  const found = (text: string) =>
    rows
      .filter((row) => row.search.toLowerCase().includes(text.toLowerCase()))
      .map((row) => row.value)

  it('puts each schema heading before its fields, and stored fields first', () => {
    expect(rows.map((row) => [row.value, row.heading])).toEqual([
      ['mixins.old.x', false],
      ['schema:documentMetadata', true],
      ['mixins.documentMetadata.status', false],
      ['mixins.documentMetadata.mediaId', false],
      ['schema:process', true],
      ['mixins.process.sapWriteback.status', false],
    ])
  })

  it('shows the path from the schema id down, and none without a schema', () => {
    expect(
      rows.flatMap((row) => (row.field ? fieldPath(row.field) : []))
    ).toEqual([
      '',
      'documentMetadata.status',
      'documentMetadata.mediaId',
      'process.sapWriteback.status',
    ])
  })

  it('finds fields by name, path and schema, always with their heading', () => {
    expect(found('mediaid label')).toEqual([
      'schema:documentMetadata',
      'mixins.documentMetadata.mediaId',
    ])
    expect(found('sapWriteback.status')).toEqual([
      'schema:process',
      'mixins.process.sapWriteback.status',
    ])
    expect(found('Document metadata')).toEqual([
      'schema:documentMetadata',
      'mixins.documentMetadata.status',
      'mixins.documentMetadata.mediaId',
    ])
    expect(found('nothing')).toEqual([])
    // no line shows the prefix of the stored path
    expect(found('mixins')).toEqual(['mixins.old.x'])
  })
})
