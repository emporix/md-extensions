import { describe, expect, it } from 'vitest'
import {
  actionsColumnWidth,
  filterByQuickSearch,
  missingActionsWidth,
  matchesQuickSearch,
  sortEnabledFirstByName,
} from './listViewHelpers'

type Item = {
  id: string
  name: Record<string, string> | string
  description?: Record<string, string>
  tags?: string[]
  enabled?: boolean
}

const agent: Item = {
  id: 'complaint-agent',
  name: { en: 'Complaint handler', de: 'Reklamation' },
  description: { en: 'Routes customer complaints', de: 'Leitet Beschwerden' },
  tags: ['support', 'chat'],
}

const values = (item: Item) => [item.id, item.name, item.description, item.tags]

describe('matchesQuickSearch', () => {
  it('matches the id', () => {
    expect(matchesQuickSearch(values(agent), 'COMPLAINT-AG')).toBe(true)
  })

  it('matches the name in any language', () => {
    expect(matchesQuickSearch(values(agent), 'reklam')).toBe(true)
    expect(matchesQuickSearch(values(agent), 'handler')).toBe(true)
  })

  it('matches the description in any language', () => {
    expect(matchesQuickSearch(values(agent), 'beschwerden')).toBe(true)
  })

  it('matches a tag', () => {
    expect(matchesQuickSearch(values(agent), 'chat')).toBe(true)
  })

  it('matches a plain-string name', () => {
    expect(matchesQuickSearch(['tool-1', 'Customers'], 'custom')).toBe(true)
  })

  it('ignores missing fields', () => {
    expect(
      matchesQuickSearch(
        values({ id: 'x', name: 'Y', description: undefined }),
        'z'
      )
    ).toBe(false)
  })

  it('treats a blank term as a match', () => {
    expect(matchesQuickSearch(values(agent), '   ')).toBe(true)
  })

  it('does not match unrelated text', () => {
    expect(matchesQuickSearch(values(agent), 'invoice')).toBe(false)
  })
})

describe('filterByQuickSearch', () => {
  const items: Item[] = [
    agent,
    { id: 'fraud', name: { en: 'Fraud scoring' }, tags: ['security'] },
  ]

  it('keeps only matching entries', () => {
    expect(
      filterByQuickSearch(items, 'security', values).map((item) => item.id)
    ).toEqual(['fraud'])
  })

  it('returns a copy of every entry for a blank term', () => {
    const result = filterByQuickSearch(items, '', values)
    expect(result).toEqual(items)
    expect(result).not.toBe(items)
  })

  it('returns nothing when no entry matches', () => {
    expect(filterByQuickSearch(items, 'nothing-here', values)).toEqual([])
  })
})

describe('sortEnabledFirstByName', () => {
  const items: Item[] = [
    { id: '1', name: 'beta', enabled: false },
    { id: '2', name: 'Alpha', enabled: false },
    { id: '3', name: 'delta', enabled: true },
    { id: '4', name: 'Charlie', enabled: true },
  ]
  const nameOf = (item: Item) => String(item.name)

  it('lists enabled entries first, each group alphabetical', () => {
    expect(
      sortEnabledFirstByName(items, nameOf, (item) => !!item.enabled).map(
        (item) => item.id
      )
    ).toEqual(['4', '3', '2', '1'])
  })

  it('sorts by name only without an enabled flag', () => {
    expect(
      sortEnabledFirstByName(items, nameOf).map((item) => item.id)
    ).toEqual(['2', '1', '4', '3'])
  })

  it('does not mutate the input', () => {
    const original = structuredClone(items)
    sortEnabledFirstByName(items, nameOf, (item) => !!item.enabled)
    expect(items).toEqual(original)
  })
})

describe('actionsColumnWidth', () => {
  it('fits four icon buttons with their gaps and the cell padding', () => {
    expect(actionsColumnWidth(4)).toBe('8.25rem')
  })

  it('never goes below the width the header label needs', () => {
    expect(actionsColumnWidth(2)).toBe('6.5rem')
    expect(actionsColumnWidth(0)).toBe('6.5rem')
  })

  it('adds the enable switch and its gap in front of the icons', () => {
    expect(actionsColumnWidth(4, true)).toBe('11.125rem')
    expect(actionsColumnWidth(3, true)).toBe('9.375rem')
    expect(actionsColumnWidth(2, true)).toBe('7.625rem')
    expect(actionsColumnWidth(0, true)).toBe('6.5rem')
  })
})

describe('missingActionsWidth', () => {
  it('leaves the room of the icons a row does not have, gaps included', () => {
    expect(missingActionsWidth(1)).toBe('1rem')
    expect(missingActionsWidth(2)).toBe('2.75rem')
  })

  it('leaves no room when the row has every action', () => {
    expect(missingActionsWidth(0)).toBeNull()
    expect(missingActionsWidth(-1)).toBeNull()
  })
})
