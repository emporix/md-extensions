import { describe, expect, it } from 'vitest'

import {
  describeReasonCode,
  parseReturnReasons,
  reasonLabel,
  resolveReasonName,
  toReasonOptions,
} from './returnReasons.helpers'
import type { ReturnReason } from '../models/Returns.model'

const damaged: ReturnReason = {
  code: 'DAMAGED',
  name: { en: 'Damaged item', de: 'Beschädigte Ware' },
}
const wrongItem: ReturnReason = {
  code: 'WRONG_ITEM',
  name: { en: 'Wrong item', de: 'Falscher Artikel' },
}

describe('parseReturnReasons', () => {
  it('keeps the configured order', () => {
    expect(parseReturnReasons([wrongItem, damaged])).toEqual([
      wrongItem,
      damaged,
    ])
  })

  it.each([
    ['no value', undefined],
    ['null', null],
    ['an object', { code: 'DAMAGED' }],
    ['a string', 'DAMAGED'],
    ['an empty string', ''],
    ['JSON text of an object', JSON.stringify({ code: 'DAMAGED' })],
    ['JSON text of a string', JSON.stringify('DAMAGED')],
  ])('treats %s as no list', (_, value) => {
    expect(parseReturnReasons(value)).toEqual([])
  })

  it('reads a list stored as JSON text like the list itself', () => {
    const list = [
      wrongItem,
      { code: '' },
      damaged,
      { code: 'DAMAGED', name: 'Duplicate' },
    ]

    expect(parseReturnReasons(JSON.stringify(list))).toEqual(
      parseReturnReasons(list)
    )
    expect(parseReturnReasons(JSON.stringify(list))).toEqual([
      wrongItem,
      damaged,
    ])
  })

  it('skips entries without a usable code', () => {
    expect(
      parseReturnReasons([
        null,
        'DAMAGED',
        { name: { en: 'No code' } },
        { code: 42 },
        { code: '' },
        { code: '   ' },
        damaged,
      ])
    ).toEqual([damaged])
  })

  it('keeps the first entry of a repeated code', () => {
    expect(
      parseReturnReasons([damaged, { code: 'DAMAGED', name: 'Duplicate' }])
    ).toEqual([damaged])
  })

  it('accepts a plain string name and drops names that are not text', () => {
    expect(
      parseReturnReasons([
        { code: 'A', name: 'Plain' },
        { code: 'B', name: { en: 'Text', de: 7 } },
        { code: 'C', name: { en: 7 } },
        { code: 'D', name: 7 },
      ])
    ).toEqual([
      { code: 'A', name: 'Plain' },
      { code: 'B', name: { en: 'Text' } },
      { code: 'C' },
      { code: 'D' },
    ])
  })

  it('does not change the configured value', () => {
    const value = [damaged, { code: 'DAMAGED' }, { code: '' }]
    const original = structuredClone(value)
    parseReturnReasons(value)
    expect(value).toEqual(original)
  })
})

describe('resolveReasonName', () => {
  it('uses the name in the UI language', () => {
    expect(resolveReasonName(damaged, 'de')).toBe('Beschädigte Ware')
  })

  it('matches the language key regardless of case', () => {
    expect(
      resolveReasonName({ code: 'X', name: { 'DE-AT': 'Kaputt' } }, 'de-at')
    ).toBe('Kaputt')
  })

  it('falls back to English when the UI language has no name', () => {
    expect(resolveReasonName(damaged, 'fr')).toBe('Damaged item')
  })

  it('falls back to the first name when there is no English one', () => {
    expect(
      resolveReasonName(
        { code: 'X', name: { fr: '', it: 'Danneggiato', pl: 'Uszkodzony' } },
        'de'
      )
    ).toBe('Danneggiato')
  })

  it('falls back to the code when the entry has no name', () => {
    expect(resolveReasonName({ code: 'X' }, 'en')).toBe('X')
    expect(resolveReasonName({ code: 'X', name: { en: ' ' } }, 'en')).toBe('X')
    expect(resolveReasonName({ code: 'X', name: '' }, 'en')).toBe('X')
  })

  it('uses a plain string name in every language', () => {
    expect(resolveReasonName({ code: 'X', name: 'Broken' }, 'de')).toBe(
      'Broken'
    )
  })
})

describe('reasonLabel', () => {
  it('shows the name with the code', () => {
    expect(reasonLabel(damaged, 'en')).toBe('DAMAGED - Damaged item')
  })

  it('shows the code once when it is also the name', () => {
    expect(reasonLabel({ code: 'OTHER' }, 'en')).toBe('OTHER')
    expect(reasonLabel({ code: 'OTHER', name: 'OTHER' }, 'en')).toBe('OTHER')
  })
})

describe('toReasonOptions', () => {
  it('lists the reasons in order with their codes as values', () => {
    expect(toReasonOptions([damaged, wrongItem], 'de')).toEqual([
      { label: 'DAMAGED - Beschädigte Ware', value: 'DAMAGED' },
      { label: 'WRONG_ITEM - Falscher Artikel', value: 'WRONG_ITEM' },
    ])
  })

  it('adds a current code that is not on the list', () => {
    expect(toReasonOptions([damaged], 'en', 'legacy-01')).toEqual([
      { label: 'DAMAGED - Damaged item', value: 'DAMAGED' },
      { label: 'legacy-01', value: 'legacy-01' },
    ])
  })

  it('does not repeat a current code that is on the list', () => {
    expect(toReasonOptions([damaged], 'en', 'DAMAGED')).toHaveLength(1)
  })

  it('adds nothing for an empty current code', () => {
    expect(toReasonOptions([damaged], 'en', '')).toHaveLength(1)
  })
})

describe('describeReasonCode', () => {
  it('names a listed code', () => {
    expect(describeReasonCode([damaged], 'DAMAGED', 'en')).toBe(
      'DAMAGED - Damaged item'
    )
  })

  it('shows a code that is not on the list as it is', () => {
    expect(describeReasonCode([damaged], 'legacy-01', 'en')).toBe('legacy-01')
  })

  it('shows nothing when the line has no code', () => {
    expect(describeReasonCode([damaged], undefined, 'en')).toBe('')
    expect(describeReasonCode([damaged], '', 'en')).toBe('')
  })
})
