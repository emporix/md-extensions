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

  it('loads the custom entity types of the host tenant with their visibility rules', async () => {
    const values = [
      {
        id: 'PO',
        name: { en: 'PO' },
        visibility: { anyOf: [{ allOf: [{ field: 'f', from: 'group.id' }] }] },
      },
    ]
    vi.mocked(listCustomEntitiesCall).mockResolvedValue({
      values,
      totalRecords: 1,
    })

    await expect(renderApi('tenant-a').getAllCustomEntities()).resolves.toEqual(
      values
    )
    expect(listCustomEntitiesCall).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 100 }),
      expect.objectContaining({ tenant: 'tenant-a' })
    )
  })

  it('rejects without a tenant and sends no request', async () => {
    await expect(renderApi('').getAllCustomEntities()).rejects.toThrow(
      'No tenant'
    )
    expect(listCustomEntitiesCall).not.toHaveBeenCalled()
  })
})
