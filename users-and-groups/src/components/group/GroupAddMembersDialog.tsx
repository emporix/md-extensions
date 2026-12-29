import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useIamApi } from '../../hooks/api/iam'
import {
  ConfirmBox,
  DataTable,
  Dialog,
  Message,
  PrimaryButton,
  SecondaryButton,
  type DataTablePaginationState,
  useToast,
} from '@emporix/component-library'
import { User } from '../../models/User.model'
import { makeCall, getApiErrorDetails } from '../../helpers/api'
import { GroupUserTypes } from '../../models/Groups.model'
import { useCustomInstanceRestrictionsToggle } from '../../hooks/useCustomInstanceRestrictionsToggle'
import {
  useRestrictionCheck,
  type LoadedGroups,
} from '../../hooks/useRestrictionCheck'
import RestrictionConflictList, {
  type RestrictionConflictItem,
} from './restrictions/RestrictionConflictList'
import useUsersTableColumns from '../../hooks/useUsersTableColumns'
import { useGroupData } from '../../context/Group.provider'
import usePagination from '../../hooks/usePagination'
import styles from './GroupAddMembersDialog.module.scss'

interface Props {
  visible: boolean
  onHide: () => void
  groupId: string | undefined
}

const GroupAddMembersDialog = (props: Props) => {
  const { groupId, onHide, visible = false } = props
  const { t } = useTranslation()
  const { getAllUsers, addUserToGroup, getAllGroups, getUser } = useIamApi()
  const { showSuccess, showError, showToast } = useToast()
  const { paginationParams, onPageCallback, onFilterCallback } = usePagination(
    undefined,
    false
  )
  const { columns, customerColumns } = useUsersTableColumns()
  const { groupMembers, syncMembers, isLoadingData, groupType } = useGroupData()
  const [isLoadingUsers, setIsLoadingUsers] = useState(false)
  const [isLoadingAdd, setIsLoadingAdd] = useState(false)
  const [users, setUsers] = useState<User[]>([])
  const [selectedUsers, setSelectedUsers] = useState<User[]>([])
  const [groups, setGroups] = useState<LoadedGroups>('loading')
  const [isChecking, setIsChecking] = useState(false)
  /** The open restriction warning: who was checked and who it is about. */
  const [warning, setWarning] = useState<{
    users: User[]
    items: RestrictionConflictItem[]
    /** Users that could not be checked. */
    unchecked: string[]
  }>()
  /** Changes when the dialog closes, which stops a running check. */
  const checkRun = useRef(0)
  const restrictionCheck = useRestrictionCheck(groups)
  const checksRestrictions =
    useCustomInstanceRestrictionsToggle() &&
    groupType !== GroupUserTypes.CUSTOMER

  useEffect(
    () => () => {
      checkRun.current += 1
      setIsChecking(false)
      setWarning(undefined)
    },
    [visible]
  )

  useEffect(() => {
    if (!visible || !checksRestrictions) return
    let active = true
    setGroups('loading')
    getAllGroups()
      .then(({ values }) => {
        if (active) setGroups(values)
      })
      .catch((e: unknown) => {
        console.error(e)
        if (active) setGroups('failed')
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the api hook returns a new function on each render
  }, [visible, checksRestrictions])

  useEffect(() => {
    ;(async () => {
      await loadUsers()
    })()
  }, [groupMembers])

  const loadUsers = async () => {
    try {
      if (!groupType) return
      const allUsers = await makeCall(
        () => getAllUsers(groupType),
        setIsLoadingUsers
      )
      const filteredUsers = allUsers.values.filter((u) => {
        return !groupMembers.find((gm) => gm.id === u.id)
      })
      setUsers(filteredUsers)
    } catch (e: unknown) {
      console.error(e)
      showError(
        t('usersAndGroups.groups.toasts.fetchUsers.error'),
        getApiErrorDetails(e)
      )
    }
  }

  const addSingleMember = async (user: User) => {
    if (!groupId) return
    try {
      await makeCall(
        () => addUserToGroup(groupId as string, user.id, groupType),
        setIsLoadingAdd
      )
      showSuccess(
        t('usersAndGroups.groups.toasts.addMember.success', {
          name: user.firstName + ' ' + user.lastName,
        })
      )
    } catch (e: unknown) {
      console.error(e)
      showError(
        t('usersAndGroups.groups.toasts.addMember.error', {
          name: user.firstName + ' ' + user.lastName,
        }),
        getApiErrorDetails(e)
      )
    }
  }

  const addMembers = async (users: User[]) => {
    try {
      for (const user of users) {
        await addSingleMember(user)
      }
      onHide()
    } catch (e: unknown) {
      console.error(e)
      await loadUsers()
    } finally {
      setSelectedUsers([])
      await syncMembers(groupType)
    }
  }

  /** Asks first when the new membership makes a restriction ineffective. */
  const confirmRestrictions = async () => {
    // the table stays usable during the check
    const checked = selectedUsers
    if (
      !groupId ||
      !checksRestrictions ||
      restrictionCheck.status !== 'ready'
    ) {
      await addMembers(checked)
      return
    }
    const run = checkRun.current
    setIsChecking(true)
    const items: RestrictionConflictItem[] = []
    const unread: string[] = []
    for (const user of checked) {
      const name = user.firstName + ' ' + user.lastName
      try {
        // the user list does not send reliable groups
        const { groupIds = [] } = await getUser(user.id)
        const conflicts = restrictionCheck.conflicts(
          [...groupIds, groupId],
          groupIds
        )
        if (!conflicts) unread.push(name)
        else if (conflicts.length > 0) items.push({ user: name, conflicts })
      } catch (e: unknown) {
        console.error(e)
        unread.push(name)
      }
      if (run !== checkRun.current) return
    }
    setIsChecking(false)
    if (items.length > 0) {
      setWarning({ users: checked, items, unchecked: unread })
      return
    }
    if (unread.length > 0) {
      showToast(
        t('usersAndGroups.groups.restrictions.conflicts.unreadUsers'),
        unread.join(', '),
        'warn'
      )
    }
    await addMembers(checked)
  }

  const pagination: DataTablePaginationState = {
    ...paginationParams,
    totalRecords: users.length,
  }

  return (
    <>
      <Dialog
        className={styles.dialog}
        header={t('usersAndGroups.groups.titles.addMembers')}
        visible={visible}
        onHide={onHide}
        // Only the rows of the table scroll; the dialog keeps its height.
        fixedHeight
      >
        <DataTable
          fillHeight
          dataKey="id"
          value={users}
          columns={
            groupType === GroupUserTypes.CUSTOMER ? customerColumns : columns
          }
          selection={selectedUsers}
          onSelectionChange={(selection) =>
            setSelectedUsers(selection as User[])
          }
          pagination={pagination}
          loading={isLoadingUsers || isLoadingData}
          onPage={onPageCallback}
          onFilter={onFilterCallback}
          selectionMode="multiple"
        />
        {checksRestrictions && restrictionCheck.status === 'unavailable' && (
          <Message
            data-testid="addMembers-restrictionMessage"
            severity="warn"
            text={t(
              'usersAndGroups.groups.restrictions.conflicts.unavailableAdd'
            )}
          />
        )}
        <div className={styles.footerActions}>
          <SecondaryButton onClick={onHide}>
            {t('global.cancel')}
          </SecondaryButton>
          <PrimaryButton
            data-testid="addMembers-addButton"
            loading={isLoadingAdd || isChecking}
            disabled={
              selectedUsers.length === 0 ||
              isLoadingAdd ||
              isChecking ||
              (checksRestrictions && groups === 'loading')
            }
            onClick={() => void confirmRestrictions()}
          >
            {t('usersAndGroups.groups.buttons.addMembers')}
          </PrimaryButton>
        </div>
      </Dialog>
      {/* outside the dialog, so that it covers the whole page */}
      <ConfirmBox
        data-testid="addMembers-restrictionDialog"
        visible={!!warning}
        title={t('usersAndGroups.groups.restrictions.conflicts.title')}
        message={
          <RestrictionConflictList
            items={warning?.items ?? []}
            unchecked={warning?.unchecked}
          />
        }
        acceptLabel={t(
          'usersAndGroups.groups.restrictions.conflicts.addAnyway'
        )}
        rejectLabel={t('global.cancel')}
        onAccept={() => {
          if (!warning) return
          setWarning(undefined)
          void addMembers(warning.users)
        }}
        onReject={() => setWarning(undefined)}
      />
    </>
  )
}

export default GroupAddMembersDialog
