/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  createGroupCall,
  createGroupUserCall,
  createUserCall,
  deleteGroupCall,
  deleteGroupUserCall,
  deleteUserCall,
  getCurrentUserScopesCall,
  getGroupCall,
  getUserCall,
  listAccessControlsCall,
  listAccessControlTemplatesCall,
  listCurrentUserAccessControlsCall,
  listGroupsCall,
  listGroupUsersCall,
  listUsersCall,
  updateUserCall,
  upsertGroupCall,
  type AccessControl,
  type AccessControlTemplate,
  type Group,
  type GroupUser,
  type User,
} from '@emporix/api-calls/next'
import { GroupUserTypes } from '../../models/Groups.model'
import { useIamApi } from './iam'

const dashboard = vi.hoisted(() => ({ tenant: '' }))

vi.mock('../../context/Dashboard.context', () => ({
  useDashboardContext: () => ({ tenant: dashboard.tenant }),
}))

vi.mock('@emporix/api-calls/next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@emporix/api-calls/next')>()),
  createGroupCall: vi.fn(),
  createGroupUserCall: vi.fn(),
  createUserCall: vi.fn(),
  deleteGroupCall: vi.fn(),
  deleteGroupUserCall: vi.fn(),
  deleteUserCall: vi.fn(),
  getCurrentUserScopesCall: vi.fn(),
  getGroupCall: vi.fn(),
  getUserCall: vi.fn(),
  listAccessControlsCall: vi.fn(),
  listAccessControlTemplatesCall: vi.fn(),
  listCurrentUserAccessControlsCall: vi.fn(),
  listGroupsCall: vi.fn(),
  listGroupUsersCall: vi.fn(),
  listUsersCall: vi.fn(),
  updateUserCall: vi.fn(),
  upsertGroupCall: vi.fn(),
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

  it('rejects without a tenant and sends no request', async () => {
    const api = renderApi('')

    await expect(api.getScopesForUser()).rejects.toBe('no tenant')
    await expect(api.getAllAccessControls()).rejects.toBe('no tenant')
    await expect(api.getAllAccessControlsForUser()).rejects.toBe('no tenant')
    await expect(api.getAccessControlsTemplates()).rejects.toBe('no tenant')
    expect(getCurrentUserScopesCall).not.toHaveBeenCalled()
    expect(listAccessControlsCall).not.toHaveBeenCalled()
    expect(listCurrentUserAccessControlsCall).not.toHaveBeenCalled()
    expect(listAccessControlTemplatesCall).not.toHaveBeenCalled()
  })
})

describe('useIamApi groups', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const group = (id: string) => ({ id }) as Group

  it('reads a page of groups with the name filter as the name param', async () => {
    vi.mocked(listGroupsCall).mockResolvedValue(page([group('g1')]))

    await expect(
      renderApi('tenant-a').getGroups(
        {
          currentPage: 2,
          rows: 25,
          sortField: 'name',
          sortOrder: -1,
          filters: { name: { value: 'admin', matchMode: 'contains' } },
        },
        GroupUserTypes.CUSTOMER
      )
    ).resolves.toEqual(page([group('g1')]))
    expect(listGroupsCall).toHaveBeenCalledWith(
      {
        pageNumber: 2,
        pageSize: 25,
        sort: 'name:DESC',
        userType: 'CUSTOMER',
        name: 'admin',
      },
      { tenant: 'tenant-a' }
    )
  })

  it('reads 1000 employee groups without table state', async () => {
    vi.mocked(listGroupsCall).mockResolvedValue(page([]))

    await renderApi('tenant-a').getGroups()

    expect(listGroupsCall).toHaveBeenCalledWith(
      { pageNumber: 1, pageSize: 1000, userType: 'EMPLOYEE', name: undefined },
      { tenant: 'tenant-a' }
    )
  })

  it('loads every group of a user type in pages of 100', async () => {
    vi.mocked(listGroupsCall).mockResolvedValue(page([group('g1')]))

    await expect(renderApi('tenant-a').getAllGroups()).resolves.toEqual({
      values: [group('g1')],
      totalRecords: 1,
    })
    expect(listGroupsCall).toHaveBeenCalledWith(
      { userType: 'EMPLOYEE', pageNumber: 1, pageSize: 100 },
      { tenant: 'tenant-a', retries: 2 }
    )
  })

  it('reads one group', async () => {
    vi.mocked(getGroupCall).mockResolvedValue(group('g1'))

    await expect(renderApi('tenant-a').getGroup('g1')).resolves.toEqual(
      group('g1')
    )
    expect(getGroupCall).toHaveBeenCalledWith('g1', { tenant: 'tenant-a' })
  })

  it('creates a group with its user type and resolves to the new id', async () => {
    vi.mocked(createGroupCall).mockResolvedValue({ id: 'g-new' })

    await expect(
      renderApi('tenant-a').createGroup(
        { name: { en: 'Buyers' } },
        GroupUserTypes.CUSTOMER
      )
    ).resolves.toBe('g-new')
    expect(createGroupCall).toHaveBeenCalledWith(
      { name: { en: 'Buyers' }, userType: 'CUSTOMER' },
      { tenant: 'tenant-a' }
    )
  })

  it('replaces a group with its user type and resolves to nothing', async () => {
    vi.mocked(upsertGroupCall).mockResolvedValue(undefined)

    await expect(
      renderApi('tenant-a').updateGroup(
        { name: { en: 'Buyers' } },
        'g1',
        GroupUserTypes.EMPLOYEE
      )
    ).resolves.toBeUndefined()
    expect(upsertGroupCall).toHaveBeenCalledWith(
      'g1',
      { name: { en: 'Buyers' }, userType: 'EMPLOYEE' },
      { tenant: 'tenant-a' }
    )
  })

  it('deletes a group, with forceDelete false unless forced', async () => {
    const api = renderApi('tenant-a')

    await api.deleteGroup('g1')
    await api.deleteGroup('g2', true)

    expect(deleteGroupCall).toHaveBeenNthCalledWith(
      1,
      'g1',
      { forceDelete: false },
      { tenant: 'tenant-a' }
    )
    expect(deleteGroupCall).toHaveBeenNthCalledWith(
      2,
      'g2',
      { forceDelete: true },
      { tenant: 'tenant-a' }
    )
  })

  it('reads the group members in one request of up to 9999', async () => {
    const member = { id: 'a1', userId: 'u1' } as GroupUser
    vi.mocked(listGroupUsersCall).mockResolvedValue(page([member]))

    await expect(renderApi('tenant-a').getGroupUsers('g1')).resolves.toEqual([
      member,
    ])
    expect(listGroupUsersCall).toHaveBeenCalledWith(
      'g1',
      { pageNumber: 1, pageSize: 9999 },
      { tenant: 'tenant-a' }
    )
  })

  it('adds and removes a group member', async () => {
    vi.mocked(createGroupUserCall).mockResolvedValue({ id: 'a1' })
    const api = renderApi('tenant-a')

    await api.addUserToGroup('g1', 'u1', GroupUserTypes.EMPLOYEE)
    await api.deleteUserFromGroup('g1', 'u1')

    expect(createGroupUserCall).toHaveBeenCalledWith(
      'g1',
      { userId: 'u1', userType: 'EMPLOYEE' },
      { tenant: 'tenant-a' }
    )
    expect(deleteGroupUserCall).toHaveBeenCalledWith('g1', 'u1', {
      tenant: 'tenant-a',
    })
  })
})

describe('useIamApi users', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const user = (id: string) => ({ id }) as User

  it('loads every user of a user type in pages of 500 with 4 retries', async () => {
    vi.mocked(listUsersCall).mockResolvedValue(page([user('u1')]))

    await expect(
      renderApi('tenant-a').getAllUsers(GroupUserTypes.CUSTOMER)
    ).resolves.toEqual({ values: [user('u1')], totalRecords: 1 })
    expect(listUsersCall).toHaveBeenCalledWith(
      { userType: 'CUSTOMER', pageNumber: 1, pageSize: 500 },
      { tenant: 'tenant-a', retries: 4 }
    )
  })

  it('reads one user', async () => {
    vi.mocked(getUserCall).mockResolvedValue(user('u1'))

    await expect(renderApi('tenant-a').getUser('u1')).resolves.toEqual(
      user('u1')
    )
    expect(getUserCall).toHaveBeenCalledWith('u1', undefined, {
      tenant: 'tenant-a',
    })
  })

  it('creates a user and resolves to the new id', async () => {
    vi.mocked(createUserCall).mockResolvedValue({ id: 'u-new' })

    await expect(
      renderApi('tenant-a').createUser({ firstName: 'Ada' })
    ).resolves.toBe('u-new')
    expect(createUserCall).toHaveBeenCalledWith(
      { firstName: 'Ada' },
      { tenant: 'tenant-a' }
    )
  })

  it('replaces and deletes a user', async () => {
    const api = renderApi('tenant-a')

    await api.updateUser('u1', { firstName: 'Ada', groupIds: ['g1'] })
    await api.deleteUser('u1')

    expect(updateUserCall).toHaveBeenCalledWith(
      'u1',
      { firstName: 'Ada', groupIds: ['g1'] },
      { tenant: 'tenant-a' }
    )
    expect(deleteUserCall).toHaveBeenCalledWith('u1', undefined, {
      tenant: 'tenant-a',
    })
  })

  it('rejects group and user calls without a tenant', async () => {
    const api = renderApi('')

    await expect(api.getGroups()).rejects.toBe('no tenant')
    await expect(api.getAllUsers()).rejects.toBe('no tenant')
    await expect(api.createGroup({}, GroupUserTypes.EMPLOYEE)).rejects.toBe(
      'no tenant'
    )
    await expect(api.updateUser('u1', {})).rejects.toBe('no tenant')
    expect(listGroupsCall).not.toHaveBeenCalled()
    expect(listUsersCall).not.toHaveBeenCalled()
    expect(createGroupCall).not.toHaveBeenCalled()
    expect(updateUserCall).not.toHaveBeenCalled()
  })
})
