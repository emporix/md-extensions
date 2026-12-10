/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import {
  CategoryType,
  createApiClient,
  listCategoriesCall,
} from '@emporix/api-calls/next'
import '../../translations/i18n'
import { toCategoryListParams } from '../../hooks/api/categories'
import { DateFilterTemplate } from './DateFilterTemplate'

/**
 * Picks `days` of the shown month in the filter's calendar, for a column with
 * `matchMode`; resolves to the value it applies.
 */
const pickDays = async (
  days: string[],
  {
    matchMode,
    selectionMode = 'single',
  }: { matchMode?: string; selectionMode?: 'single' | 'range' } = {}
) => {
  let applied: unknown
  const { container } = render(
    <DateFilterTemplate
      selectionMode={selectionMode}
      filterOptions={
        {
          value: null,
          index: 0,
          filterModel: { value: null, matchMode },
          filterApplyCallback: (value: unknown) => {
            applied = value
          },
        } as never
      }
    />
  )
  const input = container.querySelector('input')
  if (!input) throw new Error('no calendar input')
  fireEvent.focus(input)
  fireEvent.click(input)
  for (const day of days) {
    const cell = await waitFor(() => {
      const found = [
        ...document.querySelectorAll<HTMLElement>(
          '.p-datepicker td:not(.p-datepicker-other-month) span'
        ),
      ].find((span) => span.textContent?.trim() === day)
      if (!found) throw new Error('no day in the calendar')
      return found
    })
    fireEvent.click(cell)
  }
  await waitFor(() => expect(applied).toBeDefined())
  return applied
}

/**
 * The `q` of one list request, with the params the categories hook builds,
 * sent through the real api-calls client.
 */
const listQuery = async (filters: Record<string, unknown>) => {
  const client = createApiClient({
    baseURL: 'https://api.test',
    getAccessToken: () => 'token',
    getTenant: () => 'tnt',
  })
  let q: unknown
  client.defaults.adapter = async (config) => {
    q = config.params?.q
    return {
      data: [],
      status: 200,
      statusText: 'OK',
      headers: { 'x-total-count': '0' },
      config,
    }
  }
  await listCategoriesCall(
    toCategoryListParams(
      { currentPage: 1, rows: 10, filters: filters as never },
      CategoryType.CLASSIFICATION,
      false,
      true
    ),
    { tenant: 'tnt' }
  )
  return String(q)
}

describe('Valid from / Valid to day filter request', () => {
  afterEach(cleanup)

  // COP-7480: a picked day is the whole local day, from its local midnight
  // (included: a date picker saves a day as that instant) to the next one
  it('sends the picked day from its local midnight to the next one', async () => {
    const picked = (await pickDays(['17'])) as [string, string]
    const start = new Date(picked[0])
    const nextMidnight = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + 1
    ).toISOString()

    const q = await listQuery({
      'validity.from': { value: picked, matchMode: 'equals' },
    })

    expect(start.getDate()).toBe(17)
    expect(start.getHours()).toBe(0)
    expect(q).toContain(
      `validity.from:(>="${start.toISOString()}"+AND+<"${nextMidnight}")`
    )
  })

  // Valid From and Valid To are the two ends of one range: Valid From is the
  // picked day on (gte), Valid To up to the end of the picked day (lte)
  it('sends Valid From as the picked day on and Valid To up to the end of its day', async () => {
    const from = await pickDays(['17'], { matchMode: 'gte' })
    cleanup()
    const to = await pickDays(['23'], { matchMode: 'lte' })
    expect([typeof from, typeof to]).toEqual(['string', 'string'])
    const start = new Date(from as string)
    const end = new Date(to as string)
    const afterEnd = new Date(
      end.getFullYear(),
      end.getMonth(),
      end.getDate() + 1
    ).toISOString()

    const q = await listQuery({
      'validity.from': { value: from, matchMode: 'gte' },
      'validity.to': { value: to, matchMode: 'lte' },
    })

    expect([start.getDate(), start.getHours(), end.getDate()]).toEqual([
      17, 0, 23,
    ])
    expect(q).toContain(`validity.from:>="${start.toISOString()}"`)
    expect(q).toContain(`validity.to:<"${afterEnd}"`)
  })

  // The range mode stays for a column that holds one date: a picked range
  // covers its first and its last day whole
  it('sends a picked range from the first local midnight to the one after the last day', async () => {
    const picked = (await pickDays(['1', '5'], {
      selectionMode: 'range',
    })) as [string, string]
    const [start, end] = picked.map((value) => new Date(value))
    const afterLastDay = new Date(
      end.getFullYear(),
      end.getMonth(),
      end.getDate() + 1
    ).toISOString()

    const q = await listQuery({
      'validity.to': { value: picked, matchMode: 'equals' },
    })

    expect([start.getDate(), end.getDate()]).toEqual([1, 5])
    expect(q).toContain(
      `validity.to:(>="${start.toISOString()}"+AND+<"${afterLastDay}")`
    )
  })
})
