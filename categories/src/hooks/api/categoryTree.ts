import { useCallback } from 'react'
import {
  listCategoryParentsCall,
  listCategoryTreesCall,
  rebuildCategoryTreeCall,
  type ListCategoryTreesParams,
} from '@emporix/api-calls/next'
import { Category, CategoryTree } from '../../models/Category.model'
import { useDashboardContext } from '../../context/Dashboard.context'

const NO_TENANT = 'No tenant provided'

/**
 * Ported from management-dashboard `hooks/api/categoryTree.ts`. Trees,
 * rebuilds and parents include unpublished categories, as MD's calls did.
 */
export const useCategoryTreeApi = () => {
  const { tenant } = useDashboardContext()

  // The `type` filter needs the backend change from COP-6124. The responses
  // carry no type, and a backend without it ignores the param and returns
  // trees of both types, so it must reach an environment before this frontend.
  const getCategoryTrees = useCallback(
    (params?: ListCategoryTreesParams): Promise<CategoryTree[]> => {
      if (!tenant) return Promise.reject(NO_TENANT)
      return listCategoryTreesCall(
        { ...params, showUnpublished: params?.showUnpublished ?? true },
        { tenant }
      ) as Promise<CategoryTree[]>
    },
    [tenant]
  )

  const rebuildCategoryTree = useCallback(
    (rootCategoryId: string): Promise<CategoryTree> => {
      if (!tenant) return Promise.reject(NO_TENANT)
      return rebuildCategoryTreeCall(
        rootCategoryId,
        { showUnpublished: true },
        { tenant }
      ) as Promise<CategoryTree>
    },
    [tenant]
  )

  // Unpublished ancestors too, so the root of any category can be resolved.
  // One page, root first, as MD's call returned them.
  const getCategoryParents = useCallback(
    async (categoryId: string): Promise<Category[]> => {
      if (!tenant) return Promise.reject(NO_TENANT)
      const { values } = await listCategoryParentsCall(
        categoryId,
        { showUnpublished: true },
        { tenant }
      )
      return values as Category[]
    },
    [tenant]
  )

  return { getCategoryTrees, rebuildCategoryTree, getCategoryParents }
}
