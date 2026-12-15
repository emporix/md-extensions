/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { listCustomEntitiesCall } from '@emporix/api-calls/next'
import { useCustomEntitiesApi } from './customEntities'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listCustomEntitiesCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCustomEntitiesApi()).result.current
}

describe('useCustomEntitiesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads every custom entity in pages of 100', async () => {
    vi.mocked(listCustomEntitiesCall).mockResolvedValue({
      values: [{ id: 'BRAND' }] as never,
      totalRecords: 1,
    })

    await expect(renderApi('tenant-a').getAllCustomEntities()).resolves.toEqual(
      [{ id: 'BRAND' }]
    )
    expect(listCustomEntitiesCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 100 },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it('rejects without a tenant', async () => {
    await expect(renderApi('').getAllCustomEntities()).rejects.toBe(
      'No tenant provided'
    )
    expect(listCustomEntitiesCall).not.toHaveBeenCalled()
  })
})
