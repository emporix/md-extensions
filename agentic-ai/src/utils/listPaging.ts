export const LIST_PAGE_SIZE = 500
export const LIST_SORT = 'id:ASC'
const MAX_LIST_PAGES = 100

type IdentifiedItem = {
  readonly id?: string
}

export const buildListPagePath = (
  basePath: string,
  pageNumber: number,
  pageSize: number = LIST_PAGE_SIZE
): string => {
  const params = new URLSearchParams({
    pageSize: String(pageSize),
    pageNumber: String(pageNumber),
    sort: LIST_SORT,
  })
  const separator = basePath.includes('?') ? '&' : '?'
  return `${basePath}${separator}${params.toString()}`
}

/**
 * Loads every page of a list endpoint. The service caps an unpaged list at 60
 * entries, so callers page explicitly and stop on the first short page.
 * Entries repeated across pages are kept once; a page that adds nothing new
 * stops the loop so an endpoint that ignores pageNumber cannot spin forever.
 */
export const fetchAllPages = async <T extends IdentifiedItem>(
  fetchPage: (pageNumber: number, pageSize: number) => Promise<readonly T[]>,
  pageSize: number = LIST_PAGE_SIZE
): Promise<T[]> => {
  const items: T[] = []
  const seenIds = new Set<string>()

  for (let pageNumber = 1; pageNumber <= MAX_LIST_PAGES; pageNumber += 1) {
    const response = await fetchPage(pageNumber, pageSize)
    const page = Array.isArray(response) ? response : []
    let added = 0

    page.forEach((item) => {
      const id = item?.id
      if (id !== undefined && seenIds.has(id)) {
        return
      }
      if (id !== undefined) {
        seenIds.add(id)
      }
      items.push(item)
      added += 1
    })

    if (page.length < pageSize || added === 0) {
      break
    }
  }

  return items
}

/**
 * Loads every page of `basePath` with `get`, the service's own GET call.
 */
export const fetchAllListPages = <T extends IdentifiedItem>(
  get: (path: string) => Promise<readonly T[]>,
  basePath: string,
  pageSize: number = LIST_PAGE_SIZE
): Promise<T[]> =>
  fetchAllPages(
    (pageNumber, size) => get(buildListPagePath(basePath, pageNumber, size)),
    pageSize
  )
