import { useCallback } from 'react'
import {
  createGroupCall,
  createGroupUserCall,
  createUserCall,
  deleteGroupCall,
  deleteGroupUserCall,
  deleteUserCall,
  fetchAll,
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
  type GroupCreate,
  type GroupUpsert,
  type UserCreate,
  type UserUpdate,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { useDashboardContext } from '../../context/Dashboard.context'
import { Group, GroupUser, GroupUserTypes } from '../../models/Groups.model'
import type { AccessControl } from '../../models/Permissions.model'
import type { User } from '../../models/User.model'
import type { PaginatedResponse, PaginationProps } from '../usePagination'

/** The name filter's value; the API matches it against every language. */
const nameFilterValue = (filters: PaginationProps['filters']) => {
  const name = filters?.name
  return name && 'value' in name && typeof name.value === 'string'
    ? name.value
    : undefined
}

/**
 * IAM calls bound to the host tenant: the four `PermissionsProvider` needs,
 * plus groups, group members and users. Results are typed with the local
 * models; the API always sends the fields they require.
 */
export const useIamApi = () => {
  const { tenant } = useDashboardContext()

  /** The signed-in user's scopes (space-separated, '' when none) and vendor. */
  const getScopesForUser = useCallback(async () => {
    if (!tenant) {
      return Promise.reject('no tenant')
    }
    const { scopes = '', ...user } = await getCurrentUserScopesCall({ tenant })
    return { ...user, scopes }
  }, [tenant])

  /** Every access control of the tenant, in pages of 1000. */
  const getAllAccessControls = useCallback(async () => {
    if (!tenant) {
      return Promise.reject('no tenant')
    }
    const values = (await fetchAll(
      listAccessControlsCall,
      { pageSize: 1000 },
      { tenant, retries: 2 }
    )) as AccessControl[]
    return { values, totalRecords: values.length }
  }, [tenant])

  /** The signed-in user's access controls, in one request of up to 9999. */
  const getAllAccessControlsForUser = useCallback((): Promise<
    AccessControl[]
  > => {
    if (!tenant) {
      return Promise.reject('no tenant')
    }
    return fetchAll(
      listCurrentUserAccessControlsCall,
      { pageSize: 9999 },
      { tenant }
    ) as Promise<AccessControl[]>
  }, [tenant])

  /** Every access control template, with its access controls expanded. */
  const getAccessControlsTemplates = useCallback(() => {
    if (!tenant) {
      return Promise.reject('no tenant')
    }
    return fetchAll(
      listAccessControlTemplatesCall,
      { expand: 'accessControls' },
      { tenant }
    )
  }, [tenant])

  /**
   * One page of groups of `userType`, 1000 without table state. The name
   * filter goes in the `name` param; other filters and the sort go in `q`
   * and `sort`.
   */
  const getGroups = useCallback(
    (
      paginationProps?: Partial<PaginationProps>,
      userType = GroupUserTypes.EMPLOYEE
    ): Promise<PaginatedResponse<Group>> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const filters = Object.fromEntries(
        Object.entries(paginationProps?.filters ?? {}).filter(
          ([field]) => field !== 'name'
        )
      )
      const params = paginationProps
        ? fromDataTableState({ ...paginationProps, filters })
        : { pageNumber: 1, pageSize: 1000 }
      return listGroupsCall(
        {
          ...params,
          userType,
          name: nameFilterValue(paginationProps?.filters),
        },
        { tenant }
      ) as Promise<PaginatedResponse<Group>>
    },
    [tenant]
  )

  /** Every group of `userType`, in pages of 100. */
  const getAllGroups = useCallback(
    async (userType = GroupUserTypes.EMPLOYEE) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const groups = (await fetchAll(
        listGroupsCall,
        { userType, pageSize: 100 },
        { tenant, retries: 2 }
      )) as Group[]
      return { values: groups, totalRecords: groups.length }
    },
    [tenant]
  )

  const getGroup = useCallback(
    (groupId: string): Promise<Group> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return getGroupCall(groupId, { tenant }) as Promise<Group>
    },
    [tenant]
  )

  /** Creates the group and resolves to its id. */
  const createGroup = useCallback(
    async (
      group: Partial<Group>,
      groupUserType: GroupUserTypes
    ): Promise<string> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const { id } = await createGroupCall(
        { ...group, userType: groupUserType } as GroupCreate,
        { tenant }
      )
      return id
    },
    [tenant]
  )

  const updateGroup = useCallback(
    async (
      group: Partial<Group>,
      groupId: string,
      groupUserType: GroupUserTypes
    ): Promise<void> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      await upsertGroupCall(
        groupId,
        { ...group, userType: groupUserType } as GroupUpsert,
        { tenant }
      )
    },
    [tenant]
  )

  /** `force` also deletes the group's user assignments. */
  const deleteGroup = useCallback(
    (groupId: string, force = false) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return deleteGroupCall(groupId, { forceDelete: force }, { tenant })
    },
    [tenant]
  )

  const addUserToGroup = useCallback(
    (groupId: string, userId: string, userType: GroupUserTypes) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return createGroupUserCall(groupId, { userId, userType }, { tenant })
    },
    [tenant]
  )

  /** The group's user assignments, in one request of up to 9999. */
  const getGroupUsers = useCallback(
    (groupId: string): Promise<GroupUser[]> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return fetchAll(
        (params, options) => listGroupUsersCall(groupId, params, options),
        { pageSize: 9999 },
        { tenant }
      ) as Promise<GroupUser[]>
    },
    [tenant]
  )

  const deleteUserFromGroup = useCallback(
    (groupId: string, userId: string) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return deleteGroupUserCall(groupId, userId, { tenant })
    },
    [tenant]
  )

  /** Every user of `userType`, in pages of 500; each page retries 4 times. */
  const getAllUsers = useCallback(
    async (userType = GroupUserTypes.EMPLOYEE) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const users = (await fetchAll(
        listUsersCall,
        { userType, pageSize: 500 },
        { tenant, retries: 4 }
      )) as User[]
      return { values: users, totalRecords: users.length }
    },
    [tenant]
  )

  const getUser = useCallback(
    (userId: string): Promise<User> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return getUserCall(userId, undefined, { tenant }) as Promise<User>
    },
    [tenant]
  )

  /** Creates the user and resolves to its id. */
  const createUser = useCallback(
    async (user: Partial<User>): Promise<string> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const { id } = await createUserCall(user as UserCreate, { tenant })
      return id
    },
    [tenant]
  )

  /** Replaces the user: the PUT sends every field of `payload`. */
  const updateUser = useCallback(
    (userId: string, payload: Partial<User>) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return updateUserCall(userId, payload as UserUpdate, { tenant })
    },
    [tenant]
  )

  const deleteUser = useCallback(
    (userId: string) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return deleteUserCall(userId, undefined, { tenant })
    },
    [tenant]
  )

  return {
    getScopesForUser,
    getAllAccessControls,
    getAllAccessControlsForUser,
    getAccessControlsTemplates,
    getGroups,
    getAllGroups,
    getGroup,
    createGroup,
    updateGroup,
    deleteGroup,
    addUserToGroup,
    getGroupUsers,
    deleteUserFromGroup,
    getAllUsers,
    getUser,
    createUser,
    updateUser,
    deleteUser,
  }
}
