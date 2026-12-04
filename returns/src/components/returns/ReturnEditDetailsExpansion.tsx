import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DataTable,
  MoneyValue,
  type DataTableColumnProps,
} from '@emporix/component-library'

import { describeReasonCode } from '../../helpers/returnReasons.helpers'
import type {
  ReturnOrder,
  ReturnOrderItem,
  ReturnReason,
} from '../../models/Returns.model'

interface ReturnEditDetailsExpansionProps {
  readonly returnOrder: ReturnOrder
  readonly reasons: readonly ReturnReason[]
}

const ReturnEditDetailsExpansion = ({
  returnOrder,
  reasons,
}: ReturnEditDetailsExpansionProps) => {
  const { t, i18n } = useTranslation()

  const columns: DataTableColumnProps[] = useMemo(
    () => [
      {
        columnKey: 'id',
        field: 'id',
        header: t('returns.details.item.id'),
        sortable: true,
      },
      {
        columnKey: 'name',
        field: 'name',
        header: t('returns.details.item.name'),
      },
      {
        columnKey: 'returnCode',
        header: t('returns.details.returnCode'),
        field: 'reason.code',
        body: (item: ReturnOrderItem) =>
          describeReasonCode(reasons, item.reason?.code, i18n.language),
      },
      {
        columnKey: 'returnReason',
        header: t('returns.details.returnReason'),
        field: 'reason.details',
      },
      {
        columnKey: 'quantity',
        field: 'quantity',
        header: t('returns.details.item.quantity'),
      },
      {
        columnKey: 'total',
        field: 'total',
        align: 'right',
        header: t('returns.details.item.total'),
        body: (item: ReturnOrderItem) => (
          <MoneyValue
            currency={item?.total?.currency}
            locale={i18n.language}
            value={
              item.calculatedPrice?.finalPrice?.grossValue ?? item.total?.value
            }
          />
        ),
      },
    ],
    [i18n.language, t, reasons]
  )

  return (
    <DataTable
      dataKey="id"
      value={returnOrder.items}
      columns={columns}
      paginator={false}
      pagination={{ totalRecords: returnOrder.items.length }}
      // No column filters, so no empty filter row under the headers.
      showFilter={false}
    />
  )
}

export default ReturnEditDetailsExpansion
