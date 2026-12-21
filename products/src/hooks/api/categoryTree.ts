import { useCallback } from 'react'
import {
  listCategoryTreesCall,
  type ListCategoryTreesParams,
} from '@emporix/api-calls/next'
import { CategoryTree } from '../../models/Category.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/**
 * MD `useCategoryTreeApi`. Its rebuild and parents calls serve only category
 * editing, which the products module does not do, so they are not ported.
 */
export const useCategoryTreeApi = () => {
  const { tenant } = useDashboardContext()

  // The `type` filter needs the backend change from COP-6124. The responses
  // carry no type, and a backend without it ignores the param and returns
  // trees of both types, so it must reach an environment before this frontend.
  // Trees include unpublished categories unless the caller says otherwise, as
  // MD's call did.
  const getCategoryTrees = useCallback(
    (params?: ListCategoryTreesParams): Promise<CategoryTree[]> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      return listCategoryTreesCall(
        { ...params, showUnpublished: params?.showUnpublished ?? true },
        { tenant }
      ) as Promise<CategoryTree[]>
    },
    [tenant]
  )

  return { getCategoryTrees }
}
