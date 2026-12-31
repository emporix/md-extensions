import { describe, expect, it, vi } from 'vitest'
import {
  LIST_PAGE_SIZE,
  buildListPagePath,
  fetchAllListPages,
  fetchAllPages,
} from './listPaging'

const makeItems = (from: number, count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: `item-${from + index}` }))

describe('buildListPagePath', () => {
  it('asks for 500 entries per page sorted by id', () => {
    expect(buildListPagePath('/ai-service/t1/agentic/agents', 2)).toBe(
      '/ai-service/t1/agentic/agents?pageSize=500&pageNumber=2&sort=id%3AASC'
    )
  })

  it('appends to a path that already has a query string', () => {
    expect(buildListPagePath('/x?expand=a', 1, 10)).toBe(
      '/x?expand=a&pageSize=10&pageNumber=1&sort=id%3AASC'
    )
  })
})

describe('fetchAllPages', () => {
  it('uses a page size of 500 by default', () => {
    expect(LIST_PAGE_SIZE).toBe(500)
  })

  it('loads more than 60 entries with a single request', async () => {
    const fetchPage = vi.fn(async () => makeItems(0, 61))

    const items = await fetchAllPages(fetchPage)

    expect(items).toHaveLength(61)
    expect(fetchPage).toHaveBeenCalledTimes(1)
    expect(fetchPage).toHaveBeenCalledWith(1, 500)
  })

  it('keeps requesting pages until a short page arrives', async () => {
    const pages = [makeItems(0, 3), makeItems(3, 3), makeItems(6, 1)]
    const fetchPage = vi.fn(async (pageNumber: number) => pages[pageNumber - 1])

    const items = await fetchAllPages(fetchPage, 3)

    expect(items.map((item) => item.id)).toEqual(
      makeItems(0, 7).map((item) => item.id)
    )
    expect(fetchPage).toHaveBeenCalledTimes(3)
  })

  it('requests one more page when the last page is exactly full', async () => {
    const pages = [makeItems(0, 2), []]
    const fetchPage = vi.fn(async (pageNumber: number) => pages[pageNumber - 1])

    const items = await fetchAllPages(fetchPage, 2)

    expect(items).toHaveLength(2)
    expect(fetchPage).toHaveBeenCalledTimes(2)
  })

  it('keeps an entry repeated across pages only once', async () => {
    const pages = [
      [{ id: 'a' }, { id: 'b' }],
      [{ id: 'b' }, { id: 'c' }],
      [{ id: 'd' }],
    ]
    const fetchPage = vi.fn(async (pageNumber: number) => pages[pageNumber - 1])

    const items = await fetchAllPages(fetchPage, 2)

    expect(items.map((item) => item.id)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('stops when a full page brings nothing new', async () => {
    const fetchPage = vi.fn(async () => [{ id: 'a' }, { id: 'b' }])

    const items = await fetchAllPages(fetchPage, 2)

    expect(items.map((item) => item.id)).toEqual(['a', 'b'])
    expect(fetchPage).toHaveBeenCalledTimes(2)
  })

  it('treats a non-array response as an empty page', async () => {
    const fetchPage = vi.fn(
      async () => null as unknown as readonly { id: string }[]
    )

    await expect(fetchAllPages(fetchPage)).resolves.toEqual([])
  })

  it('propagates a failed page request', async () => {
    const fetchPage = vi.fn(async () => {
      throw new Error('boom')
    })

    await expect(fetchAllPages(fetchPage)).rejects.toThrow('boom')
  })
})

describe('fetchAllListPages', () => {
  it('requests every page of the list path until a short page', async () => {
    const getPath = vi.fn(async (path: string) =>
      path.includes('pageNumber=1') ? makeItems(0, 500) : makeItems(500, 12)
    )

    const items = await fetchAllListPages(
      getPath,
      '/ai-service/t1/agentic/tools'
    )

    expect(items).toHaveLength(512)
    expect(getPath.mock.calls.map(([path]) => path)).toEqual([
      '/ai-service/t1/agentic/tools?pageSize=500&pageNumber=1&sort=id%3AASC',
      '/ai-service/t1/agentic/tools?pageSize=500&pageNumber=2&sort=id%3AASC',
    ])
  })
})
