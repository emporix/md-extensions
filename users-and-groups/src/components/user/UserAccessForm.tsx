import FormGridRow from '../../components/shared/FormGridRow'
import { Controller, useFormContext, useWatch } from 'react-hook-form'
import FormGrid from '../../components/shared/FormGrid'
import { useTranslation } from 'react-i18next'
import { useLocalizedValue } from '../../hooks/useLocalizedValue'
import { useParams } from 'react-router'
import { formatDateWithTime } from '../../helpers/date'
import { Dropdown, InputText, Message } from '@emporix/component-library'
import { UserFormFields } from '../../helpers/users/users.helpers'
import { usePermissions } from '../../context/PermissionsProvider'
import { EmployeeDomains } from '../../configs/accessControls'
import { useEntraIdGroupsSync } from '../../hooks/useEntraIdGroupsSync'
import {
  useRestrictionCheck,
  type LoadedGroups,
} from '../../hooks/useRestrictionCheck'
import RestrictionConflictList from '../group/restrictions/RestrictionConflictList'
import styles from './UserAccessForm.module.scss'

interface Props {
  groups: LoadedGroups
}

const UserAccessForm = ({ groups: loadedGroups }: Props) => {
  const { t } = useTranslation()
  const { control } = useFormContext<UserFormFields>()
  const { getContentLangValue } = useLocalizedValue()
  const { hasPermission } = usePermissions()
  const canManage = hasPermission(EmployeeDomains.USERS_AND_GROUPS_MANAGER)
  const { areManualMutationsRestricted } = useEntraIdGroupsSync()
  const canAssignGroups = canManage && !areManualMutationsRestricted

  const { userId } = useParams()
  const groups = Array.isArray(loadedGroups) ? loadedGroups : []
  const groupIds = useWatch({ control, name: 'groupIds' })
  const check = useRestrictionCheck(loadedGroups)
  const found =
    check.status === 'ready' ? check.conflicts(groupIds ?? []) : undefined
  const conflicts = found ?? []
  const unchecked =
    check.status === 'unavailable' || (check.status === 'ready' && !found)

  return (
    <FormGrid>
      <FormGridRow>
        <Controller
          name="groupIds"
          control={control}
          render={({ field }) => (
            <Dropdown
              className={styles.groupsField}
              label={t('usersAndGroups.users.forms.user.userGroups')}
              filter
              multiple
              display="chip"
              disabled={!canAssignGroups}
              value={field.value ?? []}
              onChange={(e) => {
                field.onChange(e.value)
              }}
              options={groups
                .map((g) => ({
                  label: getContentLangValue(g.name),
                  value: g.id,
                }))
                .sort((a, b) => a.label.localeCompare(b.label))}
              optionLabel="label"
              optionValue="value"
            />
          )}
        />
      </FormGridRow>

      {(conflicts.length > 0 || unchecked) && (
        <FormGridRow>
          <Message
            data-testid="userAccess-restrictionMessage"
            className={styles.restrictionNote}
            severity="warn"
          >
            {unchecked ? (
              t('usersAndGroups.groups.restrictions.conflicts.unavailable')
            ) : (
              <RestrictionConflictList items={[{ conflicts }]} />
            )}
          </Message>
        </FormGridRow>
      )}

      {userId && (
        <FormGridRow>
          <Controller
            name="validFrom"
            control={control}
            render={({ field }) => (
              <InputText
                className={styles.validFromField}
                label={t('usersAndGroups.users.forms.user.validFrom')}
                disabled
                readOnly
                value={formatDateWithTime(field.value)}
              />
            )}
          />
        </FormGridRow>
      )}
    </FormGrid>
  )
}

export default UserAccessForm
