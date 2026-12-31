import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import { STATUS_COLUMN_WIDTH, buildListColumns } from './listColumns'

type Row = { id: string; status: string }

const t = ((key: string) => `t:${key}`) as unknown as TFunction
const type = { field: 'type', header: 'Type' }
const fields = (columns: readonly { field: string }[]) =>
  columns.map((column) => column.field)

describe('buildListColumns', () => {
  it('puts the ID first, then the name, the list columns and a narrow status', () => {
    const columns = buildListColumns<Row>(t, {
      name: true,
      middle: [type],
      status: (row) => row.status,
    })

    expect(fields(columns)).toEqual(['id', 'name', 'type', 'status'])
    expect(columns[0]).toMatchObject({
      header: 't:list_column_id',
      filterPlaceholder: 't:list_filter_by_id',
    })
    expect(columns[1]).toMatchObject({
      header: 't:name',
      filterPlaceholder: 't:list_filter_by_name',
    })
    const status = columns[3]
    expect(status).toMatchObject({
      header: 't:status',
      width: STATUS_COLUMN_WIDTH,
      filterPlaceholder: 't:select_status',
    })
    expect(STATUS_COLUMN_WIDTH).toBe('14rem')
    expect(status.body?.({ id: 'a', status: 'active' })).toBe('active')
    expect(status.optionLabel?.('inactive')).toBe('t:inactive')
    expect(columns.filter((column) => column.width)).toEqual([status])
  })

  it('starts with the ID when the list has no name (OAuth)', () => {
    const columns = buildListColumns<Row>(t, {
      middle: [{ field: 'url', header: 'URL' }],
      status: (row) => row.status,
    })

    expect(fields(columns)).toEqual(['id', 'url', 'status'])
  })

  it('has no status column when the list has no status (tokens)', () => {
    expect(fields(buildListColumns<Row>(t, { name: true }))).toEqual([
      'id',
      'name',
    ])
  })
})
