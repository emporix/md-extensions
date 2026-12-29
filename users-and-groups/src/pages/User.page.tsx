import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ConfirmBox,
  PrimaryButton,
  SecondaryButton,
  Tabs,
  useToast,
} from '@emporix/component-library'
import { useUIBlocker } from '../context/UIBlcoker'
import { makeCall, getApiErrorDetails, getApiErrorStatus } from '../helpers/api'
import { useIamApi } from '../hooks/api/iam'
import { useParams } from 'react-router'
import { FormProvider, useForm } from 'react-hook-form'
import { User } from '../models/User.model'
import useCustomNavigate from '../hooks/useCustomNavigate'
import { useTabs } from '../hooks/useTabs'
import UserDetailsForm from '../components/user/UserDetailsForm'
import SectionBox from '../components/shared/SectionBox'
import HeaderSection from '../components/shared/HeaderSection'
import UserAccessForm from '../components/user/UserAccessForm'
import { removeEmptyValues } from '../helpers/utils'
import { usePermissions } from '../context/PermissionsProvider'
import { EmployeeDomains } from '../configs/accessControls'
import {
  createUserForm,
  mapUserFormToPayload,
  mapUserToUserForm,
  UserFormFields,
} from '../helpers/users/users.helpers'
import { listPath, userDetailPath } from '../constants/paths'
import EntityChangelogTab from '../components/auditLog/EntityChangelogTab'
import EntraIdSyncBanner from '../components/shared/EntraIdSyncBanner'
import { useEntraIdGroupsSync } from '../hooks/useEntraIdGroupsSync'
import { useCustomInstanceRestrictionsToggle } from '../hooks/useCustomInstanceRestrictionsToggle'
import {
  useRestrictionCheck,
  type LoadedGroups,
} from '../hooks/useRestrictionCheck'
import type { RestrictionConflict } from '../helpers/groups/restrictions.helpers'
import RestrictionConflictList from '../components/group/restrictions/RestrictionConflictList'
import styles from './UserPage.module.scss'

const UserPage = () => {
  const { t } = useTranslation()
  const { blockPanel } = useUIBlocker()
  const { getUser, createUser, updateUser, getAllGroups } = useIamApi()
  const methods = useForm<UserFormFields>({ defaultValues: createUserForm() })
  const { handleSubmit, formState, reset } = methods
  const { showSuccess, showError } = useToast()
  const { navigate } = useCustomNavigate()
  const { areManualMutationsRestricted } = useEntraIdGroupsSync()
  const { syncUserAccessControls, hasPermission } = usePermissions()
  const canManage = hasPermission(EmployeeDomains.USERS_AND_GROUPS_MANAGER)
  const canViewAuditLog = hasPermission(EmployeeDomains.AUDIT_LOG_VIEWER)

  const tabIds = useMemo(
    () =>
      canViewAuditLog
        ? ['details', 'access', 'audit-log']
        : ['details', 'access'],
    [canViewAuditLog]
  )
  const { activeTab, onTabChange } = useTabs(tabIds, true)

  const { userId } = useParams()
  const [user, setUser] = useState<User>()
  const canSaveUser = canManage && (!!userId || !areManualMutationsRestricted)
  const [groups, setGroups] = useState<LoadedGroups>('loading')
  const restrictionCheck = useRestrictionCheck(groups)
  /** A save that waits for the answer to the restriction warning. */
  const [pendingSave, setPendingSave] = useState<{
    data: UserFormFields
    conflicts: RestrictionConflict[]
  }>()
  const checksRestrictions = useCustomInstanceRestrictionsToggle()
  // Groups that Entra ID manages are not checked on save. A failed request ends the wait.
  const isCheckLoading =
    checksRestrictions && !areManualMutationsRestricted && groups === 'loading'
  const isAccessOpen = activeTab === 'access'

  // Opening the Access tab loads the groups, also after a failure. The
  // restriction check needs them once on every other tab.
  useEffect(() => {
    if (!isAccessOpen && !(checksRestrictions && groups === 'loading')) return
    let active = true
    void loadGroups(() => active)
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the tab or the toggle changes
  }, [isAccessOpen, checksRestrictions])

  const loadGroups = async (isCurrent: () => boolean) => {
    try {
      const loaded = await getAllGroups()
      if (isCurrent()) setGroups(loaded.values)
    } catch (e: unknown) {
      console.error(e)
      if (!isCurrent()) return
      setGroups('failed')
      showError(
        t('usersAndGroups.users.toasts.fetchGroups.error'),
        getApiErrorDetails(e)
      )
    }
  }

  useEffect(() => {
    if (!userId) return
    void loadUser(userId)
  }, [userId])

  const loadUser = async (id: string) => {
    try {
      const loadedUser = await makeCall(() => getUser(id), blockPanel)
      reset(mapUserToUserForm(loadedUser))
      setUser(loadedUser)
    } catch (e: unknown) {
      console.error(e)
      navigate(listPath('users'))
      showError(
        t('usersAndGroups.users.toasts.fetchUser.error'),
        getApiErrorDetails(e)
      )
    }
  }

  const submitCreateUser = async (data: UserFormFields) => {
    try {
      const filteredData = removeEmptyValues(data)
      const newUser = await makeCall(() => createUser(filteredData), blockPanel)
      showSuccess(t('usersAndGroups.users.toasts.createUser.success'))
      navigate(userDetailPath(newUser), { replace: true })
    } catch (e: unknown) {
      if (getApiErrorStatus(e) === 409) {
        showError(t('usersAndGroups.users.toasts.createUser.conflictError'))
        return
      }
      showError(
        t('usersAndGroups.users.toasts.createUser.generalError'),
        getApiErrorDetails(e)
      )
    }
  }

  const submitEditUser = async (data: UserFormFields) => {
    if (!user) return
    try {
      const payload = mapUserFormToPayload(data, user)
      if (areManualMutationsRestricted) {
        payload.groupIds = user.groupIds ?? []
      }
      await makeCall(() => updateUser(user.id, payload), blockPanel)
      await makeCall(syncUserAccessControls, blockPanel)
      showSuccess(t('usersAndGroups.users.toasts.editUser.success'))
      reset(data)
    } catch (e: unknown) {
      showError(
        t('usersAndGroups.users.toasts.editUser.error'),
        getApiErrorDetails(e)
      )
    }
  }

  const submit = user ? submitEditUser : submitCreateUser

  const confirmRestrictions = async (data: UserFormFields) => {
    // The form's defaults are what is stored: reset() follows each save
    const conflicts =
      (restrictionCheck.status === 'ready' && !areManualMutationsRestricted
        ? restrictionCheck.conflicts(
            data.groupIds,
            formState.defaultValues?.groupIds as string[] | undefined
          )
        : undefined) ?? []
    if (conflicts.length > 0) {
      setPendingSave({ data, conflicts })
      return
    }
    await submit(data)
  }

  const subtitle = useMemo(() => {
    const firstName = user?.firstName ?? ''
    const lastName = user?.lastName ?? ''
    return `${firstName} ${lastName}`.trim()
  }, [user])

  const tabs = useMemo(() => {
    const baseTabs = [
      {
        id: 'details',
        label: t('usersAndGroups.users.tabs.details'),
        content: (
          <SectionBox>
            <UserDetailsForm />
          </SectionBox>
        ),
      },
      {
        id: 'access',
        label: t('usersAndGroups.users.tabs.access'),
        content: (
          <SectionBox>
            <UserAccessForm groups={groups} />
          </SectionBox>
        ),
      },
    ]

    if (!canViewAuditLog) {
      return baseTabs
    }

    return [
      ...baseTabs,
      {
        id: 'audit-log',
        label: t('auditLog.entityChangelog.tab'),
        disabled: !userId,
        content: userId ? (
          <EntityChangelogTab
            entity="employee"
            entityId={userId}
            isActive={activeTab === 'audit-log'}
          />
        ) : null,
      },
    ]
  }, [activeTab, canViewAuditLog, groups, t, userId])

  return (
    <FormProvider {...methods}>
      <HeaderSection
        title={t('usersAndGroups.users.singular')}
        subtitle={userId ? subtitle : undefined}
        backTo={() => navigate(listPath('users'))}
        moduleActions={
          <div className={styles.headerActions}>
            <SecondaryButton
              className={styles.discardButton}
              disabled={!formState.isDirty || !canSaveUser}
              onClick={() => reset()}
            >
              {t('global.discard')}
            </SecondaryButton>
            <PrimaryButton
              data-testid="user-saveButton"
              disabled={
                !formState.isValid ||
                !formState.isDirty ||
                !canSaveUser ||
                isCheckLoading
              }
              onClick={handleSubmit(confirmRestrictions)}
            >
              {t('global.save')}
            </PrimaryButton>
          </div>
        }
      />
      <ConfirmBox
        data-testid="user-restrictionDialog"
        visible={!!pendingSave}
        title={t('usersAndGroups.groups.restrictions.conflicts.title')}
        message={
          <RestrictionConflictList
            items={[{ conflicts: pendingSave?.conflicts ?? [] }]}
          />
        }
        acceptLabel={t(
          'usersAndGroups.groups.restrictions.conflicts.saveAnyway'
        )}
        rejectLabel={t('global.cancel')}
        onAccept={() => {
          if (!pendingSave) return
          setPendingSave(undefined)
          void submit(pendingSave.data)
        }}
        onReject={() => setPendingSave(undefined)}
      />
      <EntraIdSyncBanner />
      <Tabs
        tabs={tabs}
        activeTabId={activeTab ?? 'details'}
        onTabChange={onTabChange}
      />
    </FormProvider>
  )
}

export default UserPage
