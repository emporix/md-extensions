/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  listCustomInstancesCall,
  listSchemasCall,
} from '@emporix/api-calls/next'
import { useSchemaApi } from './schema'
import { useCustomInstancesApi } from './customInstances'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listSchemasCall: vi.fn(),
  listCustomInstancesCall: vi.fn(),
}))

const hooks = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => ({
    ...useSchemaApi(),
    ...useCustomInstancesApi(),
  })).result.current
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useSchemaApi', () => {
  it('reads every page of the schemas of a type', async () => {
    vi.mocked(listSchemasCall).mockImplementation(async (query) => ({
      values: Array.from({ length: query?.pageNumber === 2 ? 1 : 100 }, () => ({
        id: 'po',
      })) as never,
      totalRecords: 101,
    }))

    await expect(hooks('acme').getSchemasOfType('PO')).resolves.toHaveLength(
      101
    )
    expect(listSchemasCall).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'PO', pageSize: 100 }),
      expect.objectContaining({ tenant: 'acme' })
    )
  })

  it('rejects without a tenant', async () => {
    await expect(hooks('').getSchemasOfType('PO')).rejects.toThrow('No tenant')
    expect(listSchemasCall).not.toHaveBeenCalled()
  })
})

describe('useCustomInstancesApi', () => {
  it('loads a few instances of the type for the host tenant', async () => {
    vi.mocked(listCustomInstancesCall).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })

    await hooks('acme').getExampleInstances('PO')

    expect(listCustomInstancesCall).toHaveBeenCalledWith(
      'PO',
      { pageNumber: 1, pageSize: 5 },
      { tenant: 'acme' }
    )
  })

  it('rejects without a tenant', async () => {
    await expect(hooks('').getExampleInstances('PO')).rejects.toThrow(
      'No tenant'
    )
    expect(listCustomInstancesCall).not.toHaveBeenCalled()
  })
})
