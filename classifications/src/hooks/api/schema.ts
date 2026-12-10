import { useCallback } from 'react'
import { getSchemaCall, listSchemasCall } from '@emporix/api-calls/next'
import { Schema } from '../../models/Schema.model'
import { useDashboardContext } from '../../context/Dashboard.context'

const isMissingVersion = (version: number): boolean => !Number.isFinite(version)

/**
 * Read-only slice of the schema API: the classification pages only list the
 * schemas of a type and render mixin forms, they never author schemas.
 */
export const useSchemaApi = () => {
  const { tenant } = useDashboardContext()

  /**
   * The schemas of `type`, one page as MD's call read them (the API pages by
   * 60). Not fetchAll: the total the service sends counts the schemas of
   * every type, so fetchAll would ask for more pages and, past 60 schemas of
   * this type, read overlapping ones.
   */
  const getSchemas = useCallback(
    async (type: string): Promise<Schema[]> => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      if (!type) {
        return Promise.reject(new Error('No type provided'))
      }
      const { values } = await listSchemasCall({ type }, { tenant })
      return values as unknown as Schema[]
    },
    [tenant]
  )

  const getSchema = useCallback(
    (id: string, version: number): Promise<Schema> => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      if (!id) {
        return Promise.reject(new Error('No id provided'))
      }
      if (isMissingVersion(version)) {
        return Promise.reject(new Error('No version provided'))
      }
      return getSchemaCall(
        id,
        { version },
        { tenant }
      ) as unknown as Promise<Schema>
    },
    [tenant]
  )

  return { getSchemas, getSchema }
}
