import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DataTable,
  type DataTableColumnProps,
  type DataTableFilterEvent,
  type DataTablePaginationState,
} from '@emporix/component-library'

import { useReturnForm } from '../../contexts/ReturnForm.provider'
import { TEXT_FILTER } from '../../helpers/tables'
import styles from './ReturnAddCustomers.module.scss'
import TableActions from '../shared/TableActions'
import { usePermissions } from '../../context/PermissionsProvider'
import usePagination, {
  DEFAULT_PAGINATION_PROPS,
} from '../../hooks/usePagination'
import type { Customer } from '../../models/Customer.model'
import { EmployeeDomains } from '../../configs/accessControls'
import { currentHostUrl, hostCustomerUrl } from '../../constants/paths'

const ReturnAddCustomers = () => {
  const {
    isLoading,
    customers,
    selectedCustomer,
    selectCustomer,
    totalCustomers,
    fetchCustomers,
  } = useReturnForm()
  const { t } = useTranslation()
  const { hasPermission } = usePermissions()
  const canViewCustomers = hasPermission(EmployeeDomains.CUSTOMERS_VIEWER)

  const {
    paginationParams,
    onPageCallback,
    setTotalCount,
    setPaginationParams,
  } = usePagination(DEFAULT_PAGINATION_PROPS, false)

  // MD relied on row-click toggle for single select; keep it so body clicks
  // still select when CL suppresses the row selection event after onRowClick.
  const toggleCustomerSelection = useCallback(
    (customer: Customer) => {
      if (selectedCustomer?.id === customer.id) {
        selectCustomer(null)
      } else {
        selectCustomer(customer)
      }
    },
    [selectedCustomer, selectCustomer]
  )

  const onFilterCallback = (event: DataTableFilterEvent) => {
    setPaginationParams({
      ...paginationParams,
      first: 0,
      currentPage: 1,
      filters: event.filters,
    })
  }

  useEffect(() => {
    setTotalCount(totalCustomers)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalCustomers])

  useEffect(() => {
    fetchCustomers(paginationParams)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginationParams])

  const columns: DataTableColumnProps[] = [
    {
      columnKey: 'firstName',
      header: t('returns.create.customers.firstName'),
      field: 'firstName',
      filterField: 'firstName',
      sortable: true,
      filter: true,
      ...TEXT_FILTER,
    },
    {
      columnKey: 'lastName',
      header: t('returns.create.customers.lastName'),
      field: 'lastName',
      filterField: 'lastName',
      sortable: true,
      filter: true,
      ...TEXT_FILTER,
    },
    {
      columnKey: 'contactEmail',
      header: t('global.email'),
      field: 'contactEmail',
      filterField: 'contactEmail',
      sortable: true,
      filter: true,
      ...TEXT_FILTER,
    },
  ]

  const pagination: DataTablePaginationState = {
    ...paginationParams,
    totalRecords: totalCustomers,
  }

  // Prefer the row instance from `value` so dataKey matching stays stable.
  const selectionRow =
    selectedCustomer == null
      ? null
      : (customers.find((customer) => customer.id === selectedCustomer.id) ??
        selectedCustomer)

  return (
    <DataTable
      dataKey="id"
      className={styles.table}
      value={customers}
      columns={columns}
      selection={selectionRow}
      onSelectionChange={(next) => {
        // Single mode yields one row; tolerate an array if a caller passes one.
        if (Array.isArray(next)) {
          selectCustomer((next[0] as Customer | undefined) ?? null)
          return
        }
        selectCustomer((next as Customer | null) ?? null)
      }}
      selectionMode="single"
      onRowClick={(row) => toggleCustomerSelection(row as Customer)}
      pagination={pagination}
      lazy={true}
      sortField="created"
      sortOrder={-1}
      onFilter={onFilterCallback}
      onPage={onPageCallback}
      loading={isLoading}
      emptyTemplate={canViewCustomers ? '' : t('global.noPermissions')}
      rowActions={(customer: Customer) => (
        <TableActions
          onEdit={() =>
            // Customer details live in the customers remote; Back returns here.
            window.location.assign(
              hostCustomerUrl(customer.id, currentHostUrl())
            )
          }
        />
      )}
    />
  )
}

export default ReturnAddCustomers
