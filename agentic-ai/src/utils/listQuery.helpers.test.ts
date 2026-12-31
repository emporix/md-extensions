import { describe, expect, it } from 'vitest'
import { FilterMatchMode } from 'primereact/api'
import {
  applyListTableQuery,
  fromDataTableFilters,
  parseListQuery,
  pickListSearch,
  sameListSearch,
  statusOf,
  toDataTableFilters,
  writeListQuery,
  type ListQuery,
  type ListQueryConfig,
} from './listQuery.helpers'

const config: ListQueryConfig = {
  filters: [
    { field: 'name', kind: 'text' },
    { field: 'id', kind: 'text' },
    { field: 'type', kind: 'option', options: ['slack', 'search'] },
    { field: 'status', kind: 'option', options: ['active', 'inactive'] },
  ],
  sortFields: ['name', 'id', 'type', 'status'],
}

const defaults: ListQuery = {
  view: 'cards',
  search: '',
  filters: {},
  sortField: null,
  sortOrder: 1,
  rows: 10,
  page: 1,
}

describe('parseListQuery', () => {
  it('returns the defaults for an empty query string', () => {
    expect(parseListQuery('', config)).toEqual(defaults)
  })

  it('reads view, search, filters, sort, rows and page', () => {
    expect(
      parseListQuery(
        '?view=table&q=bot&f.name=sla&f.status=inactive&sort=name:DESC&rows=25&page=3',
        config
      )
    ).toEqual({
      view: 'table',
      search: 'bot',
      filters: { name: 'sla', status: 'inactive' },
      sortField: 'name',
      sortOrder: -1,
      rows: 25,
      page: 3,
    })
  })

  it('falls back to cards for an unknown view', () => {
    expect(parseListQuery('?view=grid', config).view).toBe('cards')
  })

  it('falls back to the default order for an unknown sort field or order', () => {
    expect(parseListQuery('?sort=createdAt:ASC', config).sortField).toBeNull()
    expect(parseListQuery('?sort=name:UP', config).sortField).toBeNull()
    expect(parseListQuery('?sort=name', config).sortField).toBeNull()
  })

  it('falls back to 10 rows for an unsupported page size', () => {
    expect(parseListQuery('?rows=500', config).rows).toBe(10)
    expect(parseListQuery('?rows=abc', config).rows).toBe(10)
  })

  it('falls back to the first page for an invalid page', () => {
    expect(parseListQuery('?page=0', config).page).toBe(1)
    expect(parseListQuery('?page=-2', config).page).toBe(1)
    expect(parseListQuery('?page=1.5', config).page).toBe(1)
  })

  it('ignores unknown filter values and unknown filter columns', () => {
    expect(
      parseListQuery('?f.status=maybe&f.type=teams&f.owner=me', config).filters
    ).toEqual({})
  })

  it('ignores a blank search term', () => {
    expect(parseListQuery('?q=%20%20', config).search).toBe('')
  })
})

describe('writeListQuery', () => {
  it('leaves every default out of the URL', () => {
    expect(writeListQuery('', config, { ...defaults })).toBe('')
  })

  it('writes every non-default value', () => {
    expect(
      writeListQuery('', config, {
        view: 'table',
        search: 'bot',
        filters: { id: 'x1', type: 'slack' },
        sortField: 'id',
        sortOrder: 1,
        rows: 50,
        page: 2,
      })
    ).toBe(
      '?view=table&q=bot&f.id=x1&f.type=slack&sort=id%3AASC&rows=50&page=2'
    )
  })

  it('round-trips through parseListQuery', () => {
    const query: ListQuery = {
      view: 'table',
      search: 'customer care',
      filters: { name: 'agent ', status: 'active' },
      sortField: 'status',
      sortOrder: -1,
      rows: 100,
      page: 4,
    }
    expect(parseListQuery(writeListQuery('', config, query), config)).toEqual(
      query
    )
  })

  it('keeps parameters that do not belong to the list', () => {
    expect(
      writeListQuery('?teamsGraphConsent=ok&view=table', config, {
        view: 'cards',
      })
    ).toBe('?teamsGraphConsent=ok')
  })

  it('returns to the first page when the search changes', () => {
    expect(writeListQuery('?view=table&page=3', config, { search: 'x' })).toBe(
      '?view=table&q=x'
    )
  })

  it('returns to the first page when a filter changes', () => {
    expect(
      writeListQuery('?page=3', config, { filters: { status: 'active' } })
    ).toBe('?f.status=active')
  })

  it('returns to the first page when the sort changes', () => {
    expect(
      writeListQuery('?page=3', config, { sortField: 'name', sortOrder: -1 })
    ).toBe('?sort=name%3ADESC')
  })

  it('keeps the page when only the view changes', () => {
    expect(writeListQuery('?page=3', config, { view: 'table' })).toBe(
      '?view=table&page=3'
    )
  })

  it('uses the page from the patch over the reset', () => {
    expect(writeListQuery('', config, { rows: 25, page: 2 })).toBe(
      '?rows=25&page=2'
    )
  })

  it('drops unknown sort fields and filter values', () => {
    expect(
      writeListQuery('', config, {
        sortField: 'owner',
        filters: { status: 'maybe', owner: 'me' },
      })
    ).toBe('')
  })
})

describe('pickListSearch', () => {
  it('keeps only the list keys', () => {
    expect(
      pickListSearch('?view=table&state=abc&f.name=x&error=no&q=a&page=2')
    ).toBe('?view=table&f.name=x&q=a&page=2')
  })

  it('returns an empty string without list keys', () => {
    expect(pickListSearch('?teamsGraphConsent=ok')).toBe('')
  })

  it('carries the filter panel keys as well', () => {
    expect(
      pickListSearch('?p.tag=chat&p.tag=audit&state=abc&p.templates=hidden')
    ).toBe('?p.tag=chat&p.tag=audit&p.templates=hidden')
  })
})

describe('writeListQuery and the filter panel keys', () => {
  it('keeps the panel keys when it rewrites the list keys', () => {
    expect(
      writeListQuery('?p.tag=chat&p.status=active&q=old', config, {
        search: 'new',
      })
    ).toBe('?p.tag=chat&p.status=active&q=new')
  })
})

describe('a second table on the page (key prefix)', () => {
  const second: ListQueryConfig = { ...config, keyPrefix: 'tpl.' }

  it('reads its own filters, sort, rows and page, and shares view and search', () => {
    const search =
      '?view=table&q=bot&f.name=main&sort=id%3AASC&page=2&tpl.f.name=starter&tpl.sort=name%3ADESC&tpl.rows=25&tpl.page=3'
    expect(parseListQuery(search, second)).toEqual({
      view: 'table',
      search: 'bot',
      filters: { name: 'starter' },
      sortField: 'name',
      sortOrder: -1,
      rows: 25,
      page: 3,
    })
    expect(parseListQuery(search, config)).toMatchObject({
      filters: { name: 'main' },
      sortField: 'id',
      rows: 10,
      page: 2,
    })
  })

  it('writes only its own keys and leaves the other table alone', () => {
    const search = '?view=table&f.name=main&sort=id%3AASC&page=2&p.tag=chat'
    expect(
      writeListQuery(search, second, { sortField: 'id', sortOrder: 1 })
    ).toBe(
      '?f.name=main&sort=id%3AASC&page=2&p.tag=chat&view=table&tpl.sort=id%3AASC'
    )
    expect(
      writeListQuery('?view=table&tpl.f.name=starter&tpl.page=3', config, {
        filters: { name: 'main' },
      })
    ).toBe('?tpl.f.name=starter&tpl.page=3&view=table&f.name=main')
  })

  it('sends every table back to its first page when the search changes', () => {
    expect(
      writeListQuery('?view=table&page=2&tpl.page=3&tpl.rows=25', config, {
        search: 'bot',
      })
    ).toBe('?tpl.rows=25&view=table&q=bot')
    expect(
      writeListQuery('?view=table&q=bot&page=2&tpl.page=3', config, {
        search: 'bot',
      })
    ).toBe('?tpl.page=3&view=table&q=bot')
  })

  it('never takes a panel group or a column filter for a second table', () => {
    expect(
      writeListQuery('?p.page=2&f.page=x&tpl.page=3', second, {
        search: 'bot',
      })
    ).toBe('?p.page=2&f.page=x&q=bot')
  })

  it('tells a new key order apart from a new state', () => {
    expect(sameListSearch('?f.name=a&view=table', 'view=table&f.name=a')).toBe(
      true
    )
    expect(sameListSearch('', '?')).toBe(true)
    expect(sameListSearch('?view=table&f.name=a', '?view=table&f.name=b')).toBe(
      false
    )
    expect(sameListSearch('?view=table', '?view=table&tpl.page=2')).toBe(false)
  })

  it('travels with the list keys to a detail page and back', () => {
    expect(
      pickListSearch(
        '?agentId=x&view=table&tpl.f.name=starter&tpl.sort=name%3AASC&tpl.rows=25&tpl.page=2&tpl.other=1'
      )
    ).toBe(
      '?view=table&tpl.f.name=starter&tpl.sort=name%3AASC&tpl.rows=25&tpl.page=2'
    )
  })
})

describe('DataTable filter conversion', () => {
  it('builds contains filters for text and equals filters for options', () => {
    const meta = toDataTableFilters(
      { ...defaults, filters: { name: 'bo', status: 'active' } },
      config
    )
    expect(meta).toEqual({
      name: { value: 'bo', matchMode: FilterMatchMode.CONTAINS },
      id: { value: null, matchMode: FilterMatchMode.CONTAINS },
      type: { value: null, matchMode: FilterMatchMode.EQUALS },
      status: { value: 'active', matchMode: FilterMatchMode.EQUALS },
    })
  })

  it('reads the set values back and drops cleared or unknown ones', () => {
    expect(
      fromDataTableFilters(
        {
          name: { value: 'bo', matchMode: FilterMatchMode.CONTAINS },
          id: { value: null, matchMode: FilterMatchMode.CONTAINS },
          type: { value: 'teams', matchMode: FilterMatchMode.EQUALS },
          status: { value: 'inactive', matchMode: FilterMatchMode.EQUALS },
        },
        config
      )
    ).toEqual({ name: 'bo', status: 'inactive' })
  })
})

describe('statusOf', () => {
  it('treats a missing enabled flag as active', () => {
    expect(statusOf(undefined)).toBe('active')
    expect(statusOf(true)).toBe('active')
    expect(statusOf(false)).toBe('inactive')
  })
})

describe('applyListTableQuery', () => {
  const rows = [
    { id: 't-3', name: 'Zendesk search', type: 'search', status: 'active' },
    { id: 't-1', name: 'Slack bot', type: 'slack', status: 'active' },
    { id: 't-2', name: 'alpha search', type: 'search', status: 'inactive' },
  ]

  it('keeps the incoming order without a sort', () => {
    expect(
      applyListTableQuery(rows, defaults, config).rows.map((row) => row.id)
    ).toEqual(['t-3', 't-1', 't-2'])
  })

  it('applies every active filter, text case-insensitive', () => {
    const result = applyListTableQuery(
      rows,
      { ...defaults, filters: { name: 'SEARCH', status: 'active' } },
      config
    )
    expect(result.rows.map((row) => row.id)).toEqual(['t-3'])
    expect(result.total).toBe(1)
  })

  it('matches option filters exactly', () => {
    expect(
      applyListTableQuery(
        rows,
        { ...defaults, filters: { type: 'slack' } },
        config
      ).rows.map((row) => row.id)
    ).toEqual(['t-1'])
  })

  it('sorts by a column in both directions', () => {
    expect(
      applyListTableQuery(
        rows,
        { ...defaults, sortField: 'name', sortOrder: 1 },
        config
      ).rows.map((row) => row.id)
    ).toEqual(['t-2', 't-1', 't-3'])
    expect(
      applyListTableQuery(
        rows,
        { ...defaults, sortField: 'name', sortOrder: -1 },
        config
      ).rows.map((row) => row.id)
    ).toEqual(['t-3', 't-1', 't-2'])
  })

  it('returns the requested page', () => {
    const many = Array.from({ length: 23 }, (_, index) => ({
      id: `id-${index}`,
    }))
    const result = applyListTableQuery(
      many,
      { ...defaults, rows: 10, page: 3 },
      config
    )
    expect(result.rows.map((row) => row.id)).toEqual([
      'id-20',
      'id-21',
      'id-22',
    ])
    expect(result.total).toBe(23)
    expect(result.page).toBe(3)
  })

  it('shows the last page for a page past the end', () => {
    const result = applyListTableQuery(rows, { ...defaults, page: 9 }, config)
    expect(result.page).toBe(1)
    expect(result.rows).toHaveLength(3)
  })

  it('returns no rows when nothing matches', () => {
    const result = applyListTableQuery(
      rows,
      { ...defaults, filters: { id: 'nothing' } },
      config
    )
    expect(result).toEqual({ rows: [], total: 0, page: 1 })
  })
})
