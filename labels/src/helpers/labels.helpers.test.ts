import { describe, expect, it } from 'vitest'
import { filterVisibleColumns, toLabelsQueryParams } from './labels.helpers'

describe('filterVisibleColumns', () => {
  const columns = [{ field: 'image' }, { field: 'name' }]

  it('shows every column when nothing was saved', () => {
    expect(filterVisibleColumns(columns, [])).toEqual(columns)
  })

  it('hides the columns saved as not visible', () => {
    expect(
      filterVisibleColumns(columns, [
        { key: 'image', visible: false },
        { key: 'name', visible: true },
      ])
    ).toEqual([{ field: 'name' }])
  })

  it('keeps an explicitly empty selection empty', () => {
    expect(
      filterVisibleColumns(columns, [
        { key: 'image', visible: false },
        { key: 'name', visible: false },
      ])
    ).toEqual([])
  })

  it('shows columns that have no saved entry', () => {
    expect(
      filterVisibleColumns(columns, [{ key: 'image', visible: false }])
    ).toEqual([{ field: 'name' }])
  })
})

describe('toLabelsQueryParams', () => {
  it('sends paging only when there is no sort or search', () => {
    expect(toLabelsQueryParams({ currentPage: 2, rows: 25 })).toEqual({
      pageNumber: 2,
      pageSize: 25,
    })
  })

  it('defaults paging to the first page of 10', () => {
    expect(toLabelsQueryParams({})).toEqual({ pageNumber: 1, pageSize: 10 })
  })

  it('maps the sort order to ASC and DESC', () => {
    expect(toLabelsQueryParams({ sortField: 'name', sortOrder: 1 }).sort).toBe(
      'name:ASC'
    )
    expect(toLabelsQueryParams({ sortField: 'name', sortOrder: -1 }).sort).toBe(
      'name:DESC'
    )
  })

  it('searches the name through q', () => {
    expect(
      toLabelsQueryParams({
        filters: { name: { value: ' Sale ', matchMode: 'contains' } },
      }).q
    ).toBe('name:~(Sale)')
  })

  it('escapes regex characters in the search', () => {
    expect(
      toLabelsQueryParams({
        filters: { name: { value: 'a.b(c)', matchMode: 'contains' } },
      }).q
    ).toBe('name:~(a\\.b\\(c\\))')
  })

  it('skips q for an empty or cleared search', () => {
    expect(
      toLabelsQueryParams({
        filters: { name: { value: '  ', matchMode: 'contains' } },
      })
    ).not.toHaveProperty('q')
    expect(
      toLabelsQueryParams({
        filters: { name: { value: null, matchMode: 'contains' } },
      })
    ).not.toHaveProperty('q')
  })
})
