/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createContactAssignmentCall,
  createLegalEntityCall,
  deleteContactAssignmentCall,
  deleteLegalEntityCall,
  deleteLocationCall,
  getContactAssignmentCall,
  getLocationCall,
  listContactAssignmentsCall,
  listLegalEntitiesCall,
  upsertContactAssignmentCall,
  upsertLegalEntityCall,
  upsertLocationCall,
} from '@emporix/api-calls/next'
import {
  createLegalEntityLocation,
  getLegalEntityWithContacts,
  listLegalEntitiesWithContacts,
} from '@emporix/api-calls/platform'
import type {
  ContactAssignment,
  LegalEntity,
  Location,
} from '../../models/LegalEntity.model'
import { useCustomerManagementApi } from './customerManagement'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createContactAssignmentCall: vi.fn(),
  createLegalEntityCall: vi.fn(),
  deleteContactAssignmentCall: vi.fn(),
  deleteLegalEntityCall: vi.fn(),
  deleteLocationCall: vi.fn(),
  getContactAssignmentCall: vi.fn(),
  getLocationCall: vi.fn(),
  listContactAssignmentsCall: vi.fn(),
  listLegalEntitiesCall: vi.fn(),
  upsertContactAssignmentCall: vi.fn(),
  upsertLegalEntityCall: vi.fn(),
  upsertLocationCall: vi.fn(),
}))

vi.mock('@emporix/api-calls/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/platform')>()),
  createLegalEntityLocation: vi.fn(),
  getLegalEntityWithContacts: vi.fn(),
  listLegalEntitiesWithContacts: vi.fn(),
}))

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useCustomerManagementApi()).result.current
}

const options = { tenant: 'tenant-a' }
const company = {
  id: 'le1',
  name: 'Acme',
  approvalGroup: [{ id: 'ca1' }],
} as unknown as LegalEntity
const assignment = {
  id: 'ca1',
  legalEntity: { id: 'le1', name: 'Acme' },
  customer: { id: 'c1', firstName: 'Jo' },
  type: 'CONTACT',
  primary: true,
  metadata: { version: 3 },
} as unknown as ContactAssignment

describe('useCustomerManagementApi legal entities', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads a page of the table with contacts, or without them when asked', async () => {
    const page = { values: [company], totalRecords: 1 }
    vi.mocked(listLegalEntitiesWithContacts).mockResolvedValue(page as never)
    vi.mocked(listLegalEntitiesCall).mockResolvedValue(page as never)
    const search = {
      currentPage: 2,
      rows: 10,
      sortField: 'name',
      sortOrder: 1,
      filters: { name: { value: 'acme', matchMode: 'contains' } },
    }
    const params = {
      pageNumber: 2,
      pageSize: 10,
      sort: 'name:ASC',
      filters: [{ field: 'name', op: 'contains', value: 'acme' }],
    }
    const api = renderApi('tenant-a')

    await expect(api.getLegalEntities(search)).resolves.toBe(page)
    await expect(api.getLegalEntities(search, false)).resolves.toBe(page)

    expect(listLegalEntitiesWithContacts).toHaveBeenCalledWith(params, options)
    expect(listLegalEntitiesCall).toHaveBeenCalledWith(params, options)
  })

  it('reads the subsidiaries as one page of 100, with contacts when asked', async () => {
    const page = { values: [company], totalRecords: 1 }
    vi.mocked(listLegalEntitiesWithContacts).mockResolvedValue(page as never)
    vi.mocked(listLegalEntitiesCall).mockResolvedValue(page as never)
    const api = renderApi('tenant-a')

    await api.getSubsidiaries('parent', true)
    await api.getSubsidiaries('parent', false)

    const params = { pageSize: 100, parentId: 'parent' }
    expect(listLegalEntitiesWithContacts).toHaveBeenCalledWith(params, options)
    expect(listLegalEntitiesCall).toHaveBeenCalledWith(params, options)
  })

  it('reads a legal entity with its contacts', async () => {
    vi.mocked(getLegalEntityWithContacts).mockResolvedValue(company as never)

    await expect(renderApi('tenant-a').getLegalEntity('le1')).resolves.toBe(
      company
    )
    expect(getLegalEntityWithContacts).toHaveBeenCalledWith('le1', options)
  })

  it('creates a legal entity and resolves to its id', async () => {
    vi.mocked(createLegalEntityCall).mockResolvedValue({ id: 'le2' })
    const body = { id: 'le2', name: 'New Co' }

    await expect(renderApi('tenant-a').createLegalEntity(body)).resolves.toBe(
      'le2'
    )
    expect(createLegalEntityCall).toHaveBeenCalledWith(body, options)
  })

  it('puts and deletes a legal entity by its id', async () => {
    const api = renderApi('tenant-a')

    await api.updateLegalEntity(company)
    await api.deleteLegalEntity('le1')

    expect(upsertLegalEntityCall).toHaveBeenCalledWith('le1', company, options)
    expect(deleteLegalEntityCall).toHaveBeenCalledWith('le1', options)
  })

  it('adds and removes approval group contacts through the legal entity', async () => {
    const api = renderApi('tenant-a')

    await api.addApprovalGroupContact(company, [{ id: 'ca2' }] as never)
    await api.removeApprovalGroupContact(company, ['ca1'])

    expect(vi.mocked(upsertLegalEntityCall).mock.calls[0][1]).toMatchObject({
      approvalGroup: [{ id: 'ca2' }, { id: 'ca1' }],
    })
    expect(vi.mocked(upsertLegalEntityCall).mock.calls[1][1]).toMatchObject({
      approvalGroup: [],
    })
  })

  it('rejects without a tenant and sends no request', async () => {
    const api = renderApi('')

    await expect(api.getLegalEntity('le1')).rejects.toBe('no tenant')
    await expect(api.getLegalEntities({})).rejects.toBe('no tenant')
    expect(getLegalEntityWithContacts).not.toHaveBeenCalled()
    expect(listLegalEntitiesWithContacts).not.toHaveBeenCalled()
  })
})

describe('useCustomerManagementApi contact assignments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("reads one page of 100 of a legal entity's contacts", async () => {
    vi.mocked(listContactAssignmentsCall).mockResolvedValue({
      values: [assignment] as never,
      totalRecords: 1,
    })

    await expect(
      renderApi('tenant-a').getContactsForEntity('le1')
    ).resolves.toEqual([assignment])
    expect(listContactAssignmentsCall).toHaveBeenCalledWith(
      { legalEntityId: 'le1', pageSize: 100 },
      options
    )
  })

  it('creates an assignment from its references and resolves to its id', async () => {
    vi.mocked(createContactAssignmentCall).mockResolvedValue({ id: 'ca9' })

    await expect(
      renderApi('tenant-a').createContactWithAssignment(assignment)
    ).resolves.toBe('ca9')
    expect(createContactAssignmentCall).toHaveBeenCalledWith(
      {
        id: 'ca1',
        legalEntity: { id: 'le1' },
        customer: { id: 'c1' },
        type: 'CONTACT',
        primary: true,
      },
      options
    )
  })

  it('puts the references, type, primary flag and version of an assignment', async () => {
    await renderApi('tenant-a').updateContactWithAssignment(assignment)

    expect(upsertContactAssignmentCall).toHaveBeenCalledWith(
      'ca1',
      {
        legalEntity: { id: 'le1' },
        customer: { id: 'c1' },
        type: 'CONTACT',
        primary: true,
        metadata: { version: 3 },
      },
      options
    )
  })

  it('sends no update without a version, as before', async () => {
    await renderApi('tenant-a').updateContactWithAssignment({
      ...assignment,
      metadata: undefined,
    } as never)

    expect(upsertContactAssignmentCall).not.toHaveBeenCalled()
  })

  it('reads and deletes an assignment by its id', async () => {
    const api = renderApi('tenant-a')

    await api.getContactAssignment('ca1')
    await api.deleteContactAssignment('ca1')

    expect(getContactAssignmentCall).toHaveBeenCalledWith(
      'ca1',
      undefined,
      options
    )
    expect(deleteContactAssignmentCall).toHaveBeenCalledWith('ca1', options)
  })
})

describe('useCustomerManagementApi locations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const location = { id: 'loc1', name: 'HQ', type: 'HEADQUARTER' } as Location

  it('creates a location on a legal entity and resolves to its id', async () => {
    vi.mocked(createLegalEntityLocation).mockResolvedValue({ id: 'loc2' })
    const body = { name: 'Branch', type: 'WAREHOUSE' } as Location

    await expect(
      renderApi('tenant-a').createLocation('le1', body)
    ).resolves.toBe('loc2')
    expect(createLegalEntityLocation).toHaveBeenCalledWith('le1', body, options)
  })

  it('reads, puts and deletes a location by its id', async () => {
    const api = renderApi('tenant-a')

    await api.getLocation('loc1')
    await api.updateLocation(location)
    await api.deleteLocation('loc1')

    expect(getLocationCall).toHaveBeenCalledWith('loc1', undefined, options)
    expect(upsertLocationCall).toHaveBeenCalledWith('loc1', location, options)
    expect(deleteLocationCall).toHaveBeenCalledWith('loc1', options)
  })
})
