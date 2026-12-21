/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  getSchemaCall,
  getSchemaReferenceCall,
  listSchemaReferencesCall,
  listSchemasCall,
} from '@emporix/api-calls/next'
import { useSchemaApi } from './schema'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getSchemaCall: vi.fn(),
  getSchemaReferenceCall: vi.fn(),
  listSchemaReferencesCall: vi.fn(),
  listSchemasCall: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useSchemaApi()).result.current
}

describe('useSchemaApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads one page of the schemas of a type, as MD did', async () => {
    // The service's total counts every type, so one page is all that is read.
    vi.mocked(listSchemasCall).mockResolvedValue({
      values: [{ id: 'seo' }] as never,
      totalRecords: 125,
    })

    await expect(renderApi('tenant-a').getSchemas('SITE')).resolves.toEqual([
      { id: 'seo' },
    ])
    expect(listSchemasCall).toHaveBeenCalledTimes(1)
    expect(listSchemasCall).toHaveBeenCalledWith(
      { type: 'SITE' },
      { tenant: 'tenant-a' }
    )
  })

  it('reads one page of the references of a type', async () => {
    vi.mocked(listSchemaReferencesCall).mockResolvedValue({
      values: [{ id: 'ref' }] as never,
      totalRecords: 9,
    })

    await expect(renderApi('tenant-a').getReferences('SITE')).resolves.toEqual([
      { id: 'ref' },
    ])
    expect(listSchemaReferencesCall).toHaveBeenCalledTimes(1)
    expect(listSchemaReferencesCall).toHaveBeenCalledWith(
      { type: 'SITE' },
      { tenant: 'tenant-a' }
    )
  })

  it('reads a schema and a reference in a given version', async () => {
    vi.mocked(getSchemaCall).mockResolvedValue({ id: 'seo' } as never)
    vi.mocked(getSchemaReferenceCall).mockResolvedValue({ id: 'ref' } as never)
    const api = renderApi('tenant-a')

    await api.getSchema('seo', 2)
    await api.getReference('ref', 0)

    expect(getSchemaCall).toHaveBeenCalledWith(
      'seo',
      { version: 2 },
      { tenant: 'tenant-a' }
    )
    expect(getSchemaReferenceCall).toHaveBeenCalledWith(
      'ref',
      { version: 0 },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant, a type, an id or a version', async () => {
    await expect(renderApi('').getSchemas('SITE')).rejects.toThrow('No tenant')
    const api = renderApi('tenant-a')
    await expect(api.getSchemas('')).rejects.toThrow('No type provided')
    await expect(api.getReference('', 1)).rejects.toThrow('No id provided')
    await expect(api.getSchema('seo', NaN)).rejects.toThrow(
      'No version provided'
    )
    expect(listSchemasCall).not.toHaveBeenCalled()
    expect(getSchemaCall).not.toHaveBeenCalled()
  })
})
