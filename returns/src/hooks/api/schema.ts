import { useCallback } from 'react'
import {
  getSchemaCall,
  getSchemaReferenceCall,
  listSchemaReferencesCall,
  listSchemasCall,
} from '@emporix/api-calls/next'
import { Reference, Schema } from '../../models/Schema.model'
import { useDashboardContext } from '../../context/Dashboard.context'

const isMissingVersion = (version: number): boolean => !Number.isFinite(version)

/**
 * Read-only slice of the schema API: the pages only render mixin forms, they
 * never author schemas. The lists read one page, as MD's calls did (the API
 * pages by 60). Not fetchAll: the total the schema service sends counts every
 * type, so fetchAll would ask for more pages and, past 60 entries of a type,
 * read overlapping ones.
 */
export const useSchemaApi = () => {
  const { tenant } = useDashboardContext()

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

  const getReferences = useCallback(
    async (type: string): Promise<Reference[]> => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      if (!type) {
        return Promise.reject(new Error('No type provided'))
      }
      const { values } = await listSchemaReferencesCall({ type }, { tenant })
      return values as unknown as Reference[]
    },
    [tenant]
  )

  const getReference = useCallback(
    (id: string, version: number): Promise<Reference> => {
      if (!tenant) {
        return Promise.reject(new Error('No tenant'))
      }
      if (!id) {
        return Promise.reject(new Error('No id provided'))
      }
      if (isMissingVersion(version)) {
        return Promise.reject(new Error('No version provided'))
      }
      return getSchemaReferenceCall(
        id,
        { version },
        { tenant }
      ) as unknown as Promise<Reference>
    },
    [tenant]
  )

  return { getSchemas, getSchema, getReferences, getReference }
}
