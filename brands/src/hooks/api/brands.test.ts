/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createBrandCall,
  deleteBrandCall,
  getBrandCall,
  listBrandsCall,
  updateBrandCall,
} from '@emporix/api-calls/next'
import { useBrandsApi } from './brands'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createBrandCall: vi.fn(),
  deleteBrandCall: vi.fn(),
  getBrandCall: vi.fn(),
  listBrandsCall: vi.fn(),
  updateBrandCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useBrandsApi()).result.current
}

const loaded = {
  id: 'acme',
  name: 'Acme',
  metadata: {
    createdAt: '2026-01-01T00:00:00.000Z',
    modifiedAt: '2026-05-01T00:00:00.000Z',
    version: 3,
    mixins: { erp: 'https://example.test/erp_v1.json' },
  },
  mixins: { erp: { code: 'B-1' } },
}

describe('useBrandsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads one page with the table sort and filters for the host tenant', async () => {
    vi.mocked(listBrandsCall).mockResolvedValue({
      values: [loaded] as never,
      totalRecords: 26,
    })

    await expect(
      renderApi('tenant-a').getBrands({
        currentPage: 2,
        rows: 25,
        sortField: 'name',
        sortOrder: 1,
        filters: { name: { value: 'Ac', matchMode: 'contains' } },
      })
    ).resolves.toEqual({ values: [loaded], totalRecords: 26 })
    expect(listBrandsCall).toHaveBeenCalledWith(
      {
        pageNumber: 2,
        pageSize: 25,
        sort: 'name:ASC',
        filters: [{ field: 'name', op: 'contains', value: 'Ac' }],
      },
      { tenant: 'tenant-a' }
    )
  })

  it('reads, creates, updates and deletes a brand by its id', async () => {
    const api = renderApi('tenant-a')

    await api.getBrand('acme')
    await api.createBrand({ name: 'New', description: '' })
    await api.updateBrand({ ...loaded, name: 'Acme 2' })
    await api.deleteBrand(loaded)

    const options = { tenant: 'tenant-a' }
    expect(getBrandCall).toHaveBeenCalledWith('acme', options)
    expect(createBrandCall).toHaveBeenCalledWith(
      { name: 'New', description: '' },
      options
    )
    // PUT replaces the mixins, so the loaded ones go back with the edit.
    expect(updateBrandCall).toHaveBeenCalledWith(
      'acme',
      { ...loaded, name: 'Acme 2' },
      options
    )
    expect(deleteBrandCall).toHaveBeenCalledWith('acme', options)
  })
})
