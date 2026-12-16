import { useCallback } from 'react'
import {
  fetchAll,
  getCurrentUserScopesCall,
  listAccessControlsCall,
  listAccessControlTemplatesCall,
  listCurrentUserAccessControlsCall,
  listUserGroupsCall,
} from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'
import type { AccessControl } from '../../models/Permissions.model'

/**
 * The IAM calls `PermissionsProvider` needs, bound to the host tenant, plus the
 * customer's groups the customer page shows.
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
    // The API always sends the fields the local model requires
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

  /** The user's groups, in one request of up to 9999. */
  const getAllGroupsForUser = useCallback(
    (userId: string) => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      return fetchAll(
        (params, options) => listUserGroupsCall(userId, params, options),
        { pageSize: 9999 },
        { tenant }
      )
    },
    [tenant]
  )

  return {
    getScopesForUser,
    getAllAccessControls,
    getAllAccessControlsForUser,
    getAccessControlsTemplates,
    getAllGroupsForUser,
  }
}
