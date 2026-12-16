/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  getCurrentUserScopesCall,
  listAccessControlsCall,
  listAccessControlTemplatesCall,
  listCurrentUserAccessControlsCall,
  listUserGroupsCall,
  type AccessControl,
  type AccessControlTemplate,
} from '@emporix/api-calls/next'
import { useIamApi } from './iam'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  getCurrentUserScopesCall: vi.fn(),
  listAccessControlsCall: vi.fn(),
  listAccessControlTemplatesCall: vi.fn(),
  listCurrentUserAccessControlsCall: vi.fn(),
  listUserGroupsCall: vi.fn(),
}))

const accessControl = (id: string) => ({ id }) as AccessControl
const page = <T>(values: T[]) => ({ values, totalRecords: values.length })

const renderApi = (tenant: string) => {
  dashboard.tenant = tenant
  return renderHook(() => useIamApi()).result.current
}

describe('useIamApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reads the user scopes for the host tenant', async () => {
    vi.mocked(getCurrentUserScopesCall).mockResolvedValue({
      scopes: 'tax.tax_read tax.tax_manage',
      vendorId: 'vendor-1',
    })

    await expect(renderApi('tenant-a').getScopesForUser()).resolves.toEqual({
      scopes: 'tax.tax_read tax.tax_manage',
      vendorId: 'vendor-1',
    })
    expect(getCurrentUserScopesCall).toHaveBeenCalledWith({
      tenant: 'tenant-a',
    })
  })

  it('gives empty scopes when the user has none', async () => {
    vi.mocked(getCurrentUserScopesCall).mockResolvedValue({})

    await expect(renderApi('tenant-a').getScopesForUser()).resolves.toEqual({
      scopes: '',
    })
  })

  it('loads the tenant access controls in pages of 1000', async () => {
    vi.mocked(listAccessControlsCall).mockResolvedValue(
      page([accessControl('ac-1'), accessControl('ac-2')])
    )

    await expect(renderApi('tenant-a').getAllAccessControls()).resolves.toEqual(
      {
        values: [accessControl('ac-1'), accessControl('ac-2')],
        totalRecords: 2,
      }
    )
    expect(listAccessControlsCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 1000 },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it('loads the user access controls in one request of up to 9999', async () => {
    vi.mocked(listCurrentUserAccessControlsCall).mockResolvedValue(
      page([accessControl('ac-1')])
    )

    await expect(
      renderApi('tenant-a').getAllAccessControlsForUser()
    ).resolves.toEqual([accessControl('ac-1')])
    expect(listCurrentUserAccessControlsCall).toHaveBeenCalledTimes(1)
    expect(listCurrentUserAccessControlsCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 9999 },
      { tenant: 'tenant-a' }
    )
  })

  it('loads the templates with their access controls expanded', async () => {
    const template = { id: 'template-1' } as AccessControlTemplate
    vi.mocked(listAccessControlTemplatesCall).mockResolvedValue(
      page([template])
    )

    await expect(
      renderApi('tenant-a').getAccessControlsTemplates()
    ).resolves.toEqual([template])
    expect(listAccessControlTemplatesCall).toHaveBeenCalledWith(
      { expand: 'accessControls', pageNumber: 1, pageSize: 60 },
      { tenant: 'tenant-a' }
    )
  })

  it("loads the user's groups in one request of up to 9999", async () => {
    const groups = [{ id: 'g1' }, { id: 'g2' }]
    vi.mocked(listUserGroupsCall).mockResolvedValue(page(groups) as never)

    await expect(
      renderApi('tenant-a').getAllGroupsForUser('c1')
    ).resolves.toEqual(groups)
    expect(listUserGroupsCall).toHaveBeenCalledTimes(1)
    expect(listUserGroupsCall).toHaveBeenCalledWith(
      'c1',
      { pageNumber: 1, pageSize: 9999 },
      { tenant: 'tenant-a' }
    )
  })

  it('rejects without a tenant and sends no request', async () => {
    const api = renderApi('')

    await expect(api.getScopesForUser()).rejects.toBe('no tenant')
    await expect(api.getAllAccessControls()).rejects.toBe('no tenant')
    await expect(api.getAllAccessControlsForUser()).rejects.toBe('no tenant')
    await expect(api.getAccessControlsTemplates()).rejects.toBe('no tenant')
    await expect(api.getAllGroupsForUser('c1')).rejects.toBe('no tenant')
    expect(getCurrentUserScopesCall).not.toHaveBeenCalled()
    expect(listAccessControlsCall).not.toHaveBeenCalled()
    expect(listCurrentUserAccessControlsCall).not.toHaveBeenCalled()
    expect(listAccessControlTemplatesCall).not.toHaveBeenCalled()
    expect(listUserGroupsCall).not.toHaveBeenCalled()
  })
})
