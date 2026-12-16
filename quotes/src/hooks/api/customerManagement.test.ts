/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  listLegalEntitiesCall,
  type LegalEntity,
} from '@emporix/api-calls/next'
import {
  getLegalEntityWithContacts,
  listLegalEntitiesWithContacts,
} from '@emporix/api-calls/platform'
import { useCustomerManagementApi } from './customerManagement'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  listLegalEntitiesCall: vi.fn(),
}))

vi.mock('@emporix/api-calls/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/platform')>()),
  getLegalEntityWithContacts: vi.fn(),
  listLegalEntitiesWithContacts: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCustomerManagementApi()).result.current
}

const company = { id: 'le1', name: 'Acme' } as LegalEntity
const search = {
  currentPage: 2,
  rows: 10,
  filters: { name: { value: 'acme', matchMode: 'contains' } },
}

describe('useCustomerManagementApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('searches legal entities without contacts for the host tenant', async () => {
    const page = { values: [company], totalRecords: 1 }
    vi.mocked(listLegalEntitiesCall).mockResolvedValue(page)

    await expect(
      renderApi('tenant-a').getLegalEntities(search, false)
    ).resolves.toBe(page)
    expect(listLegalEntitiesCall).toHaveBeenCalledWith(
      {
        pageNumber: 2,
        pageSize: 10,
        filters: [{ field: 'name', op: 'contains', value: 'acme' }],
      },
      { tenant: 'tenant-a' }
    )
    expect(listLegalEntitiesWithContacts).not.toHaveBeenCalled()
  })

  it('adds the contacts by default', async () => {
    vi.mocked(listLegalEntitiesWithContacts).mockResolvedValue({
      values: [],
      totalRecords: 0,
    })

    await renderApi('tenant-a').getLegalEntities({ currentPage: 1, rows: 10 })

    expect(listLegalEntitiesWithContacts).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 10 },
      { tenant: 'tenant-a' }
    )
    expect(listLegalEntitiesCall).not.toHaveBeenCalled()
  })

  it('reads one legal entity with its contacts', async () => {
    const withContacts = { ...company, contacts: [] }
    vi.mocked(getLegalEntityWithContacts).mockResolvedValue(withContacts)

    await expect(renderApi('tenant-a').getLegalEntity('le1')).resolves.toBe(
      withContacts
    )
    expect(getLegalEntityWithContacts).toHaveBeenCalledWith('le1', {
      tenant: 'tenant-a',
    })
  })

  it('rejects without a tenant and sends no request', async () => {
    const api = renderApi('')

    await expect(api.getLegalEntities({})).rejects.toThrow('No tenant')
    await expect(api.getLegalEntity('le1')).rejects.toThrow('No tenant')
    expect(listLegalEntitiesCall).not.toHaveBeenCalled()
    expect(getLegalEntityWithContacts).not.toHaveBeenCalled()
  })

  it('loads every matching legal entity without contacts, in pages of 100', async () => {
    vi.mocked(listLegalEntitiesCall).mockResolvedValue({
      values: [company],
      totalRecords: 1,
    })

    await expect(
      renderApi('tenant-a').getAllLegalEntities({
        rows: 2,
        filters: { id: { value: ['le1', 'le2'], matchMode: 'equals' } },
      })
    ).resolves.toEqual([company])
    expect(listLegalEntitiesCall).toHaveBeenCalledWith(
      {
        pageNumber: 1,
        pageSize: 2,
        filters: [{ field: 'id', op: 'in', value: ['le1', 'le2'] }],
      },
      { tenant: 'tenant-a', retries: 2 }
    )
    expect(listLegalEntitiesWithContacts).not.toHaveBeenCalled()
  })
})
