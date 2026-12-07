import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DataTable,
  Message,
  StatusBadge,
  type DataTableColumnProps,
  type DataTableFilterEvent,
  type DataTablePaginationState,
} from '@emporix/component-library'

import { useReturnForm } from '../../contexts/ReturnForm.provider'
import { TEXT_FILTER } from '../../helpers/tables'
import TableActions from '../shared/TableActions'
import OrderCustomerFilter from './OrderCustomerFilter'
import { usePermissions } from '../../context/PermissionsProvider'
import usePagination, {
  DEFAULT_PAGINATION_PROPS,
} from '../../hooks/usePagination'
import { useSites } from '../../context/SitesProvider'
import {
  buildOrderListFilters,
  isAnonymousOrder,
  orderCustomerName,
  requestorDisplayName,
} from '../../helpers/returnWizard.helpers'
import type { Order } from '../../models/Order.model'
import { EmployeeDomains, VendorDomains } from '../../configs/accessControls'
import { currentHostUrl, hostCustomerUrl } from '../../constants/paths'
import styles from './ReturnAddOrders.module.scss'

const ReturnAddOrders = ({ isActive }: { readonly isActive: boolean }) => {
  const {
    isLoading,
    orders,
    selectedOrders,
    selectedCustomer,
    requestor,
    toggleOrder,
    totalOrdersCount,
    fetchCustomerOrders,
    cancelOrderRequests,
  } = useReturnForm()
  const { t } = useTranslation()
  const { sites } = useSites()
  const { hasPermission } = usePermissions()
  const canViewOrders =
    hasPermission(EmployeeDomains.ORDERS_VIEWER) ||
    hasPermission(VendorDomains.VENDOR_ORDERS_VIEWER)

  const {
    paginationParams,
    onPageCallback,
    setTotalCount,
    totalCount,
    setPaginationParams,
  } = usePagination(DEFAULT_PAGINATION_PROPS, false)

  useEffect(() => {
    setTotalCount(totalOrdersCount)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalOrdersCount])

  const onFilterCallback = (event: DataTableFilterEvent) => {
    setPaginationParams({
      ...paginationParams,
      first: 0,
      currentPage: 1,
      filters: event.filters,
    })
  }

  // Lists only anonymous orders while no customer or order narrows the list.
  const [anonymousOnly, setAnonymousOnly] = useState(false)

  // A customer or a picked order narrows the list instead; the switch is
  // turned off then, so it is never on but unusable.
  useEffect(() => {
    if (requestor.kind !== 'none') {
      setAnonymousOnly(false)
    }
  }, [requestor.kind])
  const narrowingRef = useRef<string>()

  useEffect(() => {
    // The filters a pick, a deselect, or a customer adds, without typed ones.
    const narrowing = JSON.stringify(
      buildOrderListFilters(
        undefined,
        selectedCustomer,
        selectedOrders,
        anonymousOnly
      )
    )
    const narrowingChanged =
      narrowingRef.current !== undefined && narrowingRef.current !== narrowing
    narrowingRef.current = narrowing
    // A later page of the previous list may not exist in the new one.
    if (narrowingChanged && paginationParams.currentPage !== 1) {
      // The old page's request may still answer; it must not fill the table.
      cancelOrderRequests()
      setPaginationParams({ ...paginationParams, first: 0, currentPage: 1 })
      return
    }
    void fetchCustomerOrders({
      ...paginationParams,
      filters: buildOrderListFilters(
        paginationParams.filters,
        selectedCustomer,
        selectedOrders,
        anonymousOnly
      ),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    paginationParams,
    selectedCustomer,
    isActive,
    selectedOrders,
    anonymousOnly,
  ])

  const columns: DataTableColumnProps[] = [
    {
      columnKey: 'id',
      header: t('returns.create.orders.orderNumber'),
      field: 'id',
      filterField: 'id',
      sortable: true,
      filter: true,
      ...TEXT_FILTER,
    },
    {
      columnKey: 'customer',
      header: t('returns.create.orders.customer'),
      // Set shares, so the columns keep their width whatever the rows hold;
      // the order number takes the rest.
      headerStyle: { width: '20%' },
      // The order's customer name.
      field: 'customer.name',
      filterField: 'customer.name',
      filter: true,
      ...TEXT_FILTER,
      // Name or anonymous-only, in one small panel under the filter cell.
      filterElement: (options: {
        value: unknown
        filterApplyCallback: (value?: unknown) => void
      }) => (
        <OrderCustomerFilter
          name={typeof options.value === 'string' ? options.value : ''}
          anonymousOnly={anonymousOnly}
          canFilterAnonymous={requestor.kind === 'none'}
          onNameChange={(value) => options.filterApplyCallback(value)}
          onAnonymousChange={setAnonymousOnly}
        />
      ),
      body: (order: Order) =>
        isAnonymousOrder(order) ? (
          <StatusBadge
            status={t('returns.create.orders.anonymous')}
            data-testid={`anonymous-order-${order.id}`}
          />
        ) : (
          orderCustomerName(order)
        ),
    },
    {
      columnKey: 'customer.email',
      header: t('global.email'),
      headerStyle: { width: '28%' },
      field: 'customer.email',
      filterField: 'customer.email',
      sortable: true,
      filter: true,
      ...TEXT_FILTER,
    },
  ]

  const pagination: DataTablePaginationState = {
    first: paginationParams.first,
    rows: paginationParams.rows,
    filters: paginationParams.filters,
    totalRecords: totalCount,
  }

  // Says whose orders the list shows, and from which site once one is picked:
  // "Ann Lee's orders", then "Ann Lee's orders - Main Site".
  const listInfo = () => {
    if (requestor.kind === 'none') {
      return anonymousOnly
        ? t('returns.create.anonymousOrdersOnly')
        : t('returns.create.notSelectedCustomer')
    }
    const siteCode = selectedOrders[0]?.siteCode
    // The site's name when the tenant's sites are loaded, else its code.
    const site = siteCode
      ? sites?.find((entry) => entry.code === siteCode)?.name || siteCode
      : undefined
    if (requestor.kind === 'anonymous') {
      return site
        ? t('returns.create.anonymousOrdersOfSite', {
            email: requestor.email,
            site,
          })
        : t('returns.create.anonymousOrders', { email: requestor.email })
    }
    const name = requestorDisplayName(requestor)
    return site
      ? t('returns.create.customerOrdersOfSite', { name, site })
      : t('returns.create.customerOrders', { name })
  }

  return (
    <>
      {canViewOrders && (
        <Message
          className={styles.listInfo}
          severity="info"
          text={listInfo()}
          data-testid="orders-list-info"
        />
      )}
      <DataTable
        dataKey="id"
        className={styles.table}
        value={orders}
        columns={columns}
        selection={selectedOrders}
        onSelectionChange={(selection) => toggleOrder(selection as Order[])}
        selectionMode="multiple"
        pagination={pagination}
        lazy={true}
        sortField="created"
        sortOrder={-1}
        onFilter={onFilterCallback}
        onPage={onPageCallback}
        loading={isLoading}
        emptyTemplate={canViewOrders ? '' : t('global.noPermissions')}
        rowActions={(order: Order) =>
          isAnonymousOrder(order) ? null : (
            <TableActions
              onEdit={() =>
                // Customer details live in the customers remote; Back returns here.
                window.location.assign(
                  hostCustomerUrl(order.customer.id, currentHostUrl())
                )
              }
            />
          )
        }
      />
    </>
  )
}

export default ReturnAddOrders
