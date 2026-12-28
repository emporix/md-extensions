import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { FormProvider, useForm } from 'react-hook-form'
import { Tabs } from '@emporix/component-library'
import {
  createGroupForm,
  GroupFormFields,
  mapGroupToGroupForm,
} from '../helpers/groups/groupForm.helpers'
import useCustomNavigate from '../hooks/useCustomNavigate'
import { useTabs } from '../hooks/useTabs'
import { useCustomInstanceRestrictionsToggle } from '../hooks/useCustomInstanceRestrictionsToggle'
import HeaderSection from '../components/shared/HeaderSection'
import { listPath } from '../constants/paths'
import { useLocalizedValue } from '../hooks/useLocalizedValue'
import GroupMembers from '../components/group/GroupMembers'
import GroupPageActions from '../components/group/GroupPageActions'
import GroupDetails from '../components/group/GroupDetails'
import GroupRestrictionsTab from '../components/group/restrictions/GroupRestrictionsTab'
import { useGroupData } from '../context/Group.provider'
import type { Group } from '../models/Groups.model'
import { usePermissions } from '../context/PermissionsProvider'
import { GroupRoleProvider } from '../context/GroupRole.provider'
import { EmployeeDomains } from '../configs/accessControls'
import EntityChangelogTab from '../components/auditLog/EntityChangelogTab'
import EntraIdSyncBanner from '../components/shared/EntraIdSyncBanner'

const RESTRICTIONS_TAB = 'custom-instance-restrictions'

const GroupPage = () => {
  const { t } = useTranslation()
  const methods = useForm<GroupFormFields>({
    defaultValues: createGroupForm(),
    mode: 'onChange',
  })
  const { navigate } = useCustomNavigate()
  const { getContentLangValue } = useLocalizedValue()
  const { hasPermission } = usePermissions()
  const canManage = hasPermission(EmployeeDomains.USERS_AND_GROUPS_MANAGER)
  const canViewAuditLog = hasPermission(EmployeeDomains.AUDIT_LOG_VIEWER)
  const showsRestrictions = useCustomInstanceRestrictionsToggle()

  const tabIds = useMemo(
    () => [
      'details',
      'members',
      ...(showsRestrictions ? [RESTRICTIONS_TAB] : []),
      ...(canViewAuditLog ? ['audit-log'] : []),
    ],
    [canViewAuditLog, showsRestrictions]
  )
  const { activeTab, onTabChange } = useTabs(tabIds, true)

  const { groupId } = useParams()
  const { group } = useGroupData()
  // Here, as the actions unmount on the audit log tab
  const [outdatedGroup, setOutdatedGroup] = useState<Group>()

  // Here, not in a tab: a link can open any tab, and Save sends the whole group
  const { reset, trigger } = methods
  useEffect(() => {
    if (!group) return
    reset(mapGroupToGroupForm(group))
    // Keep Save's isValid gate in sync with the loaded values
    void trigger()
  }, [group, reset, trigger])

  // Keep details mounted across GroupPage re-renders (form dirty updates,
  // i18n). Remounting GroupDetails would reset() and clear isDirty.
  const detailsContent = useMemo(() => <GroupDetails />, [])

  const membersContent = useMemo(() => <GroupMembers />, [])

  const restrictionsContent = useMemo(() => <GroupRestrictionsTab />, [])

  const tabs = useMemo(() => {
    const baseTabs = [
      {
        id: 'details',
        label: t('usersAndGroups.groups.tabs.details'),
        content: detailsContent,
      },
      {
        id: 'members',
        label: t('usersAndGroups.groups.tabs.members'),
        content: membersContent,
        disabled: !group,
      },
      ...(showsRestrictions
        ? [
            {
              id: RESTRICTIONS_TAB,
              label: t('usersAndGroups.groups.tabs.restrictions'),
              content: restrictionsContent,
              disabled: !group,
            },
          ]
        : []),
    ]

    if (!canViewAuditLog) {
      return baseTabs
    }

    return [
      ...baseTabs,
      {
        id: 'audit-log',
        label: t('auditLog.entityChangelog.tab'),
        disabled: !group,
        content:
          groupId && group ? (
            <EntityChangelogTab
              entity="group"
              entityId={groupId}
              isActive={activeTab === 'audit-log'}
            />
          ) : null,
      },
    ]
  }, [
    activeTab,
    canViewAuditLog,
    detailsContent,
    group,
    groupId,
    membersContent,
    restrictionsContent,
    showsRestrictions,
    t,
  ])

  // Tabs scrolls to the active header whenever it gets a new list
  const visibleTabs = useMemo(() => tabs.filter((tab) => !tab.disabled), [tabs])

  return (
    <FormProvider {...methods}>
      {/* Around the header too: Discard puts the role type back (COP-7405). */}
      <GroupRoleProvider>
        <HeaderSection
          title={t('usersAndGroups.groups.plurals.groups.singular')}
          subtitle={groupId ? getContentLangValue(group?.name) : undefined}
          backTo={() => navigate(listPath('groups'))}
          moduleActions={
            activeTab !== 'audit-log' ? (
              <GroupPageActions
                activeTab={activeTab}
                managerPermissions={canManage}
                outdatedGroup={outdatedGroup}
                onOutdated={setOutdatedGroup}
              />
            ) : undefined
          }
        />
        <EntraIdSyncBanner />
        <Tabs
          data-testid="group-tabs"
          tabs={visibleTabs}
          activeTabId={activeTab ?? 'details'}
          onTabChange={onTabChange}
        />
      </GroupRoleProvider>
    </FormProvider>
  )
}

export default GroupPage
