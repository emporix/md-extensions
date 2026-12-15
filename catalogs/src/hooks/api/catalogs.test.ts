/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createCatalogCall,
  deleteCatalogCall,
  getCatalogCall,
  listCatalogsCall,
  upsertCatalogCall,
} from '@emporix/api-calls/next'
import type { Catalog } from '../../models/Catalog.model'
import { useCatalogsApi } from './catalogs'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createCatalogCall: vi.fn(),
  deleteCatalogCall: vi.fn(),
  getCatalogCall: vi.fn(),
  listCatalogsCall: vi.fn(),
  upsertCatalogCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCatalogsApi()).result.current
}

const options = { tenant: 'tenant-a' }

const loaded = {
  id: 'summer',
  name: { en: 'Summer' },
  status: 'visible',
  visibility: { visible: true },
  metadata: { version: 2, mixins: { erp: 'https://example.test/erp.json' } },
  mixins: { erp: { code: 'C-1' } },
} as Catalog

describe('useCatalogsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads one page with the sort, paging and column filters as query params', async () => {
    vi.mocked(listCatalogsCall).mockResolvedValue({
      values: [loaded] as never,
      totalRecords: 26,
    })

    await expect(
      renderApi('tenant-a').getCatalogsPage({
        currentPage: 2,
        rows: 25,
        sortField: 'createdAt',
        sortOrder: -1,
        filters: {
          'name.en': { value: 'Sum', matchMode: 'contains' },
          publishedSite: { value: 'main', matchMode: 'contains' },
        },
      })
    ).resolves.toEqual({ values: [loaded], totalRecords: 26 })
    expect(listCatalogsCall).toHaveBeenCalledWith(
      {
        pageNumber: 2,
        pageSize: 25,
        sort: 'createdAt:DESC',
        filters: [
          { field: 'name.en', op: 'contains', value: 'Sum' },
          { field: 'publishedSite', op: 'contains', value: 'main' },
        ],
      },
      options
    )
  })

  it('passes ids as they are: the calls encode them in the path', async () => {
    const api = renderApi('tenant-a')

    await api.getCatalog('a/b')
    await api.deleteCatalog('a/b')

    expect(getCatalogCall).toHaveBeenCalledWith('a/b', options)
    expect(deleteCatalogCall).toHaveBeenCalledWith('a/b', options)
  })

  it('resolves a create to the new id', async () => {
    vi.mocked(createCatalogCall).mockResolvedValue({ id: 'new-id' })
    const body = { name: { en: 'New' } } as Catalog

    await expect(renderApi('tenant-a').createCatalog(body)).resolves.toBe(
      'new-id'
    )
    expect(createCatalogCall).toHaveBeenCalledWith(body, options)
  })

  it('puts the catalog without its read-only status and leaves the given object alone', async () => {
    vi.mocked(upsertCatalogCall).mockResolvedValue(undefined)
    const withoutStatus: Partial<Catalog> = { ...loaded }
    delete withoutStatus.status

    await expect(renderApi('tenant-a').updateCatalog(loaded)).resolves.toBe(
      false
    )
    expect(upsertCatalogCall).toHaveBeenCalledWith(
      'summer',
      withoutStatus,
      options
    )
    expect(loaded.status).toBe('visible')
  })

  it('reports a PUT that created the catalog', async () => {
    vi.mocked(upsertCatalogCall).mockResolvedValue({ id: 'summer' })

    await expect(renderApi('tenant-a').updateCatalog(loaded)).resolves.toBe(
      true
    )
  })
})
