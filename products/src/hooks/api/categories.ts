import { useCallback } from 'react'
import {
  CategoryType as ApiCategoryType,
  createCategoryAssignmentCall,
  deleteCategoryAssignmentByReferenceCall,
  fetchAll,
  getCategoryCall,
  listCategoriesByReferenceCall,
  listCategoriesCall,
  listCategoryTreesCall,
  type ListCategoriesParams,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps, type PaginatedResponse } from '../usePagination'
import { Category, CategoryType } from '../../models/Category.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/**
 * List params as MD's category list sent them: the table state (column
 * filters in `q`), the type as one more `q` clause, and showRoots and
 * showUnpublished only when true.
 */
export const toCategoryListParams = (
  pagination: Partial<PaginationProps>,
  type?: CategoryType,
  showRoots?: boolean,
  showUnpublished?: boolean
): ListCategoriesParams => {
  const params = fromDataTableState(pagination)
  const q = [params.q, type && `type:${type}`].filter(Boolean).join(' ')
  return {
    ...params,
    ...(q ? { q } : {}),
    ...(showRoots ? { showRoots } : {}),
    ...(showUnpublished ? { showUnpublished } : {}),
  }
}

/**
 * Category calls bound to the host tenant. Single categories and trees
 * include unpublished ones, as MD's calls did.
 */
export const useCategoriesApi = () => {
  const { tenant } = useDashboardContext()

  /** The standard category trees. */
  const getCategoryTrees = useCallback(async () => {
    if (!tenant) return Promise.reject(new Error('No tenant'))
    return listCategoryTreesCall(
      { showUnpublished: true, type: ApiCategoryType.STANDARD },
      { tenant }
    )
  }, [tenant])

  /** Every matching category, in pages of `initialPagination.rows` (100). */
  const getAllCategories = useCallback(
    async (
      initialPagination: Partial<PaginationProps> = {
        currentPage: 1,
        rows: 100,
      },
      type?: CategoryType,
      showRoots?: boolean,
      showUnpublished?: boolean
    ): Promise<Category[]> => {
      if (!tenant) {
        throw new Error('No tenant provided')
      }
      return fetchAll(
        listCategoriesCall,
        toCategoryListParams(
          initialPagination,
          type,
          showRoots,
          showUnpublished
        ),
        { tenant, retries: 2 }
      ) as Promise<Category[]>
    },
    [tenant]
  )

  const getCategory = useCallback(
    (id: string): Promise<Category> => {
      if (!tenant) return Promise.reject('No tenant provided')
      return getCategoryCall(
        id,
        { showUnpublished: true },
        { tenant }
      ) as Promise<Category>
    },
    [tenant]
  )

  const getCategoriesPaginated = useCallback(
    (
      paginationParams: Partial<PaginationProps>,
      type?: CategoryType,
      showRoots?: boolean,
      showUnpublished?: boolean
    ): Promise<PaginatedResponse<Category>> => {
      if (!tenant) return Promise.reject('No tenant provided')
      return listCategoriesCall(
        toCategoryListParams(
          paginationParams,
          type,
          showRoots,
          showUnpublished
        ),
        { tenant }
      ) as Promise<PaginatedResponse<Category>>
    },
    [tenant]
  )

  /** The categories the product is assigned to: one page, as MD's call read it. */
  const fetchCategoriesForAssignment = useCallback(
    async (productId: string): Promise<Category[]> => {
      if (!tenant) return Promise.reject('No tenant provided')
      const { values } = await listCategoriesByReferenceCall(
        productId,
        undefined,
        { tenant }
      )
      return values as Category[]
    },
    [tenant]
  )

  /** Assigns the product to the category and resolves to the assignment id. */
  const assignProductToCategory = useCallback(
    async (categoryId: string, productId: string): Promise<string> => {
      if (!tenant) return Promise.reject('No tenant provided')
      const { id } = await createCategoryAssignmentCall(
        categoryId,
        { ref: { id: productId, type: 'PRODUCT' } },
        { tenant }
      )
      return id
    },
    [tenant]
  )

  const deleteAssignmentToCategory = useCallback(
    (categoryId: string, productId: string): Promise<void> => {
      if (!tenant) return Promise.reject('No tenant provided')
      return deleteCategoryAssignmentByReferenceCall(categoryId, productId, {
        tenant,
      })
    },
    [tenant]
  )

  return {
    getCategoryTrees,
    getAllCategories,
    getCategory,
    getCategoriesPaginated,
    fetchCategoriesForAssignment,
    assignProductToCategory,
    deleteAssignmentToCategory,
  }
}
