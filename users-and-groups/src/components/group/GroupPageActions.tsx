import { useCallback, useState } from 'react'
import {
  getGroupRoleType,
  GroupFormFields,
  mapGroupFormToPayload,
  RoleType,
} from '../../helpers/groups/groupForm.helpers'
import { removeEmptyValues } from '../../helpers/utils'
import {
  getApiErrorDetails,
  getApiErrorResourceId,
  getApiErrorStatus,
  getConflictErrorToast,
} from '../../helpers/api'
import { useTranslation } from 'react-i18next'
import { useUIBlocker } from '../../context/UIBlcoker'
import { useIamApi } from '../../hooks/api/iam'
import { useFormContext, useFormState, useWatch } from 'react-hook-form'
import { useParams } from 'react-router'
import { hasRestrictionIssues } from '../../helpers/groups/restrictions.helpers'
import {
  ConfirmBox,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from '@emporix/component-library'
import useCustomNavigate from '../../hooks/useCustomNavigate'
import GroupAddMembersDialog from './GroupAddMembersDialog'
import { useGroupData } from '../../context/Group.provider'
import { useGroupRole } from '../../context/GroupRole.provider'
import { makeCall } from '../../helpers/api'
import { GroupUserTypes, type Group } from '../../models/Groups.model'
import { usePermissions } from '../../context/PermissionsProvider'
import styles from './GroupPageActions.module.scss'
import { useEntraIdGroupsSync } from '../../hooks/useEntraIdGroupsSync'
import { useCustomInstanceRestrictionsToggle } from '../../hooks/useCustomInstanceRestrictionsToggle'

interface Props {
  activeTab: string | undefined
  managerPermissions?: boolean
  /** The loaded group someone else changed; loading it again replaces it. */
  outdatedGroup?: Group
  onOutdated: (group: Group) => void
}

import { groupDetailPath } from '../../constants/paths'
const GroupPageActions = (props: Props) => {
  const {
    activeTab,
    managerPermissions = false,
    outdatedGroup,
    onOutdated,
  } = props
  const { t } = useTranslation()
  const { blockPanel } = useUIBlocker()
  const { createGroup, updateGroup } = useIamApi()
  const { handleSubmit, reset, control } = useFormContext<GroupFormFields>()
  const { isDirty, isValid, dirtyFields } = useFormState({ control })
  const accessControlsDirty = !!dirtyFields.accessControls
  const [name, restrictions, vendorId] = useWatch({
    control,
    name: ['name', 'customInstanceRestrictions', 'vendorId'],
  })
  const { groupId } = useParams()
  const { activeRoleType, resetRoleType } = useGroupRole()
  const { group, syncGroup, groupType } = useGroupData()
  const showsRestrictions = useCustomInstanceRestrictionsToggle()
  // react-hook-form skips the rules of fields whose tab is not mounted, so
  // what Save needs is checked on the values
  const isComplete =
    Object.values(name ?? {}).some((value) => value?.trim()) &&
    (activeRoleType !== RoleType.VENDOR || !!vendorId) &&
    // Nobody could fix them on a hidden tab
    !(showsRestrictions && hasRestrictionIssues(restrictions ?? [])) &&
    (!groupId || !!group)
  const canSave =
    isValid &&
    isComplete &&
    (isDirty || accessControlsDirty) &&
    managerPermissions
  const canDiscard = (isDirty || accessControlsDirty) && managerPermissions
  const { showSuccess, showError } = useToast()
  const { navigate } = useCustomNavigate()
  const { syncUserAccessControls, templates } = usePermissions()
  const { areManualMutationsRestricted } = useEntraIdGroupsSync()
  const canAddMembers = managerPermissions && !areManualMutationsRestricted

  const [isMembersDialogOpened, setIsMembersDialogOpened] = useState(false)
  const [hasConflict, setHasConflict] = useState(false)

  const discard = () => {
    reset()
    // The role type radio is not a form field: put it back to the one the
    // group opens with, matching the values reset() restored (COP-7405).
    resetRoleType(getGroupRoleType(group))
  }

  const reload = async () => {
    setHasConflict(false)
    resetRoleType(getGroupRoleType(group))
    await makeCall(syncGroup, blockPanel)
  }

  const submitCreateGroup = useCallback(
    async (data: GroupFormFields) => {
      try {
        const templateId = templates[0]?.id
        const usesTemplates =
          data.oeTemplates.length > 0 || data.dcpTemplates.length > 0
        if (usesTemplates && !templateId) {
          showError(t('usersAndGroups.groups.toasts.createGroup.error'))
          return
        }
        const payload = mapGroupFormToPayload(data, templateId)
        const filteredData = removeEmptyValues(payload)
        const newGroupId = await makeCall(
          () => createGroup(filteredData, groupType),
          blockPanel
        )
        showSuccess(t('usersAndGroups.groups.toasts.createGroup.success'))
        navigate(groupDetailPath(newGroupId), {
          replace: true,
        })
      } catch (e: unknown) {
        if (getApiErrorStatus(e) === 409) {
          const { title, detail } = getConflictErrorToast(
            e,
            t('usersAndGroups.groups.toasts.createGroup.conflictError', {
              name: data.id ?? getApiErrorResourceId(e) ?? '',
            })
          )
          showError(title, detail)
          return
        }
        showError(
          t('usersAndGroups.groups.toasts.createGroup.error'),
          getApiErrorDetails(e)
        )
      }
    },
    [
      templates,
      createGroup,
      groupType,
      blockPanel,
      navigate,
      t,
      showSuccess,
      showError,
    ]
  )

  const submitEditGroup = useCallback(
    async (data: GroupFormFields) => {
      if (!group) return

      // Hotfix COP-3557
      if (groupType === GroupUserTypes.CUSTOMER && group?.templates?.length > 0)
        return

      try {
        const templateId = templates[0]?.id
        const usesTemplates =
          data.oeTemplates.length > 0 || data.dcpTemplates.length > 0
        if (usesTemplates && !templateId) {
          showError(t('usersAndGroups.groups.toasts.editGroup.error'))
          return
        }
        const payload = mapGroupFormToPayload(data, templateId, group)
        // IAM keeps the stored restrictions when the field is missing
        if (!showsRestrictions) delete payload.customInstanceRestrictions
        const filteredData = removeEmptyValues(payload)
        await makeCall(
          () => updateGroup(filteredData, group.id, groupType),
          blockPanel
        )
        showSuccess(t('usersAndGroups.groups.toasts.editGroup.success'))
        await makeCall(syncGroup, blockPanel)
        await makeCall(syncUserAccessControls, blockPanel)
      } catch (e: unknown) {
        console.error(e)
        if (getApiErrorStatus(e) === 409) {
          setHasConflict(true)
          onOutdated(group)
          return
        }
        showError(
          t('usersAndGroups.groups.toasts.editGroup.error'),
          getApiErrorDetails(e)
        )
      }
    },
    [
      group,
      onOutdated,
      templates,
      groupType,
      showsRestrictions,
      updateGroup,
      blockPanel,
      syncGroup,
      syncUserAccessControls,
      t,
      showSuccess,
      showError,
    ]
  )

  return (
    <>
      <ConfirmBox
        data-testid="group-conflictDialog"
        visible={hasConflict}
        title={t('usersAndGroups.groups.dialogs.conflict.title')}
        message={t('usersAndGroups.groups.dialogs.conflict.text')}
        acceptLabel={t('usersAndGroups.groups.dialogs.conflict.reload')}
        rejectLabel={t('usersAndGroups.groups.dialogs.conflict.close')}
        onAccept={() => void reload()}
        onReject={() => setHasConflict(false)}
      />
      {activeTab !== 'members' ? (
        <>
          <SecondaryButton
            className={styles.discardButton}
            data-testid="group-discardButton"
            disabled={!canDiscard}
            onClick={discard}
          >
            {t('global.discard')}
          </SecondaryButton>
          <PrimaryButton
            disabled={!canSave}
            data-testid="group-saveButton"
            onClick={
              group && group === outdatedGroup
                ? () => setHasConflict(true)
                : handleSubmit(group ? submitEditGroup : submitCreateGroup)
            }
          >
            {t('global.save')}
          </PrimaryButton>
        </>
      ) : (
        <>
          <PrimaryButton
            disabled={!canAddMembers}
            onClick={() => setIsMembersDialogOpened(true)}
          >
            {t('usersAndGroups.groups.buttons.addMembers')}
          </PrimaryButton>
          <GroupAddMembersDialog
            visible={isMembersDialogOpened}
            groupId={group?.id}
            onHide={() => setIsMembersDialogOpened(false)}
          />
        </>
      )}
    </>
  )
}

export default GroupPageActions
