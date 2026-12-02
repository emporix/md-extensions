/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import {
  CategoryType,
  createApiClient,
  getCategories,
} from '@emporix/api-calls'
import '../../translations/i18n'
import { DateFilterTemplate } from './DateFilterTemplate'

/** Picks `days` of the shown month in the filter's calendar; resolves to the value it applies. */
const pickDays = async (
  days: string[],
  selectionMode: 'single' | 'range' = 'single'
) => {
  let applied: unknown
  const { container } = render(
    <DateFilterTemplate
      selectionMode={selectionMode}
      filterOptions={
        {
          value: null,
          index: 0,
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
  return applied as [string, string]
}

/** The `q` of one list request, sent through the real api-calls client. */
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
  await getCategories(
    'tnt',
    { currentPage: 1, rows: 10, filters: filters as never },
    CategoryType.CLASSIFICATION,
    false,
    true
  )
  return String(q)
}

describe('Valid from / Valid to day filter request', () => {
  afterEach(cleanup)

  // COP-7480: a picked day is the whole local day, from its local midnight
  // (included: a date picker saves a day as that instant) to the next one
  it('sends the picked day from its local midnight to the next one', async () => {
    const picked = await pickDays(['17'])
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

  // A picked range covers its first and its last day whole
  it('sends a picked range from the first local midnight to the one after the last day', async () => {
    const picked = await pickDays(['1', '5'], 'range')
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
