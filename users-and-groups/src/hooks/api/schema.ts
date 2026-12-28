import { useCallback } from 'react'
import { fetchAll, listSchemasCall, type Schema } from '@emporix/api-calls/next'
import { useDashboardContext } from '../../context/Dashboard.context'

export const useSchemaApi = () => {
  const { tenant } = useDashboardContext()

  /** Every mixin schema assigned to the type, in pages of 100. */
  const getSchemasOfType = useCallback(
    (type: string): Promise<Schema[]> => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      return fetchAll(
        async (params, options) => {
          const { values } = await listSchemasCall({ ...params, type }, options)
          // The API's total counts every type, so a short page is the end
          return { values, totalRecords: values.length }
        },
        { pageSize: 100 },
        { tenant, retries: 2 }
      )
    },
    [tenant]
  )

  return { getSchemasOfType }
}
