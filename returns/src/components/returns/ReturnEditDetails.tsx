import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Controller, type Control, type FieldErrors } from 'react-hook-form'
import { BsPersonFill } from 'react-icons/bs'
import { FiExternalLink } from 'react-icons/fi'
import {
  Calendar,
  DataTable,
  Dropdown,
  FieldLabel,
  InputSwitch,
  InputText,
  SecondaryButton,
  SectionBox,
  type DataTableColumnProps,
} from '@emporix/component-library'

import FormGrid from '../shared/FormGrid'
import FormGridRow from '../shared/FormGridRow'
import EmptyContent from '../shared/EmptyContent'
import ReasonCodeField from './ReasonCodeField'
import ReturnEditDetailsExpansion from './ReturnEditDetailsExpansion'
import TotalMoneyValue from './TotalMoneyValue'
import { usePermissions } from '../../context/PermissionsProvider'
import { getArrayFromEnum } from '../../helpers/utils'
import {
  ReturnDetails,
  ReturnOrder,
  ReturnReason,
  ReturnStatus,
} from '../../models/Returns.model'
import { EmployeeDomains, VendorDomains } from '../../configs/accessControls'
import { HOST_ORDER_PATH } from '../../constants/paths'
import { toCalendarDate } from '../../helpers/date'
import styles from './ReturnEditDetails.module.scss'

interface ReturnEditDetailsProps {
  readonly returnDetails?: ReturnDetails
  /** The tenant's reason list; empty when none is configured. */
  readonly reasons: readonly ReturnReason[]
  readonly control: Control<ReturnDetails>
  readonly errors: FieldErrors<ReturnDetails>
}

const ReturnEditDetails = ({
  returnDetails,
  reasons,
  control,
  errors,
}: ReturnEditDetailsProps) => {
  const { t } = useTranslation()
  const [expandedRows, setExpandedRows] = useState<ReturnOrder[]>()
  const { hasPermission } = usePermissions()
  const canManage = hasPermission(EmployeeDomains.RETURNS_MANAGER)
  const canViewOrders =
    hasPermission(EmployeeDomains.ORDERS_VIEWER) ||
    hasPermission(VendorDomains.VENDOR_ORDERS_VIEWER)

  const columns: DataTableColumnProps[] = useMemo(
    () => [
      { columnKey: 'expander', expander: true, style: { width: '3em' } },
      { columnKey: 'id', field: 'id' },
    ],
    []
  )

  const total =
    returnDetails?.calculatedPrice?.finalPrice?.grossValue ??
    returnDetails?.total?.value

  return (
    <>
      <SectionBox
        name={t('returns.details.sectionTitle')}
        className={styles.section}
      >
        <FormGrid>
          <FormGridRow>
            <div className={styles.thirdField}>
              <Calendar
                label={t('returns.details.createdDate')}
                value={toCalendarDate(returnDetails?.metadata.createdAt)}
                dateFormat={t('global.dateFormat')}
                disabled
              />
            </div>
            <div className={styles.thirdField}>
              <Calendar
                label={t('returns.details.expiryDate')}
                value={toCalendarDate(returnDetails?.expiryDate)}
                dateFormat={t('global.dateFormat')}
                disabled
              />
            </div>
            <Controller
              control={control}
              name="approvalStatus"
              render={({ field }) => (
                <div className={styles.halfField}>
                  <Dropdown
                    label={t('returns.details.status')}
                    disabled={!canManage}
                    value={field.value}
                    placeholder=""
                    options={getArrayFromEnum(ReturnStatus).map((status) => ({
                      label: status,
                      value: status,
                    }))}
                    onChange={(e) => field.onChange(e.value)}
                  />
                </div>
              )}
            />
          </FormGridRow>
          <FormGridRow>
            <div className={styles.thirdField}>
              <InputText
                label={t('returns.details.site')}
                value={returnDetails?.siteCode ?? ''}
                disabled
              />
            </div>
            <div className={styles.halfField}>
              <InputText
                label={t('returns.details.customerEmail')}
                value={returnDetails?.requestor?.email ?? ''}
                readOnly
                data-testid="customer-email-input"
              />
            </div>
          </FormGridRow>
          <FormGridRow>
            <Controller
              control={control}
              name="reason.code"
              render={({ field }) => (
                <div className={styles.codeField}>
                  <ReasonCodeField
                    reasons={reasons}
                    label={t('returns.details.returnCode')}
                    error={errors.reason?.code?.message}
                    readOnly={!canManage}
                    data-testid="code-input"
                    value={field.value || ''}
                    onChange={field.onChange}
                  />
                </div>
              )}
            />
            <Controller
              control={control}
              name="reason.details"
              render={({ field }) => (
                <div className={styles.detailsField}>
                  <InputText
                    label={t('returns.details.returnReason')}
                    error={errors.reason?.details?.message}
                    readOnly={!canManage}
                    data-testid="details-input"
                    value={field.value || ''}
                    onChange={field.onChange}
                  />
                </div>
              )}
            />
          </FormGridRow>
          <FormGridRow>
            <Controller
              control={control}
              name="received"
              render={({ field }) => (
                <div className={styles.switchField}>
                  <FieldLabel>{t('returns.details.received')}</FieldLabel>
                  <InputSwitch
                    disabled={!canManage}
                    checked={field.value}
                    onChange={(e) => field.onChange(e.value)}
                    invalid={Boolean(errors.received?.message)}
                  />
                  {errors.received?.message ? (
                    <span className={styles.error}>
                      {errors.received.message}
                    </span>
                  ) : null}
                </div>
              )}
            />
            <Controller
              control={control}
              name="submitter"
              render={({ field }) => (
                <div className={styles.submitterField}>
                  <FieldLabel>{t('returns.details.submittedBy')}</FieldLabel>
                  <div className={styles.submitter}>
                    <BsPersonFill size={20} color="var(--grey-5)" aria-hidden />
                    <div>
                      {field.value?.firstName && field.value?.lastName
                        ? `${field.value.firstName} ${field.value.lastName}`
                        : '-'}
                    </div>
                  </div>
                </div>
              )}
            />
          </FormGridRow>
        </FormGrid>
      </SectionBox>

      <DataTable
        dataKey="id"
        className={styles.table}
        value={returnDetails?.orders ?? []}
        columns={columns}
        expandedRows={expandedRows}
        onRowToggle={(rows) => setExpandedRows(rows as ReturnOrder[])}
        rowExpansionTemplate={(returnOrder) => (
          <ReturnEditDetailsExpansion
            returnOrder={returnOrder as ReturnOrder}
            reasons={reasons}
          />
        )}
        sortField="created"
        sortOrder={-1}
        paginator={false}
        showHeaders={false}
        pagination={{ totalRecords: returnDetails?.orders?.length ?? 0 }}
        emptyTemplate={<EmptyContent text={t('global.noDataFound')} />}
        rowActions={(returnOrder: ReturnOrder) => (
          <div className={styles.rowActions}>
            <SecondaryButton
              disabled={!canViewOrders}
              className={styles.viewOrderButton}
              data-testid={`view-order-${returnOrder.id}`}
              onClick={() =>
                // Order details live in the host, not in this remote.
                window.location.assign(HOST_ORDER_PATH(returnOrder.id))
              }
            >
              {t('returns.details.viewOrder')}
              {/* A stroke icon at bold-label weight; the thin Bootstrap outline
                  looked hairline next to the 700 uppercase label. */}
              <FiExternalLink
                size={13}
                strokeWidth={2.5}
                aria-hidden
                data-testid="view-order-icon"
              />
            </SecondaryButton>
          </div>
        )}
      />

      {total !== undefined && (
        <TotalMoneyValue
          value={total}
          currency={returnDetails?.total?.currency ?? ''}
          label={t('returns.details.total')}
        />
      )}
    </>
  )
}

export default ReturnEditDetails
