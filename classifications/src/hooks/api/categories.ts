import { useCallback } from 'react'
import {
  createCategoryCall,
  deleteCategoryCall,
  fetchAll,
  getCategoryCall,
  listCategoriesCall,
  patchCategoryCall,
  upsertCategoryCall,
  type CategoryCreate,
  type CategoryPatch,
  type CategoryUpsert,
  type ListCategoriesParams,
} from '@emporix/api-calls/next'
import { fromDataTableState } from '@emporix/api-calls/primereact'
import { PaginationProps } from '../usePagination'
import { Category, CategoryType } from '../../models/Category.model'
import { useDashboardContext } from '../../context/Dashboard.context'

const NO_TENANT = 'No tenant provided'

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
 * Ported from management-dashboard `hooks/api/categories.ts` (product
 * assignment calls dropped: nothing in this remote assigns products). The
 * tenant comes from the host `appState` instead of MD's `useTenant()`.
 * Every call sends what MD's did: reads include unpublished categories, and
 * writes send `publish` from the body's `published`.
 */
export const useCategoriesApi = () => {
  const { tenant } = useDashboardContext()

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
        throw new Error(NO_TENANT)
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
      if (!tenant) return Promise.reject(NO_TENANT)
      return getCategoryCall(
        id,
        { showUnpublished: true },
        { tenant }
      ) as Promise<Category>
    },
    [tenant]
  )

  /** Replaces the category; of its metadata only the version is sent. */
  const updateCategory = useCallback(
    (category: Partial<Category>): Promise<unknown> => {
      if (!tenant) return Promise.reject(NO_TENANT)
      return upsertCategoryCall(
        category.id as string,
        {
          ...category,
          metadata: { version: category.metadata?.version },
        } as CategoryUpsert,
        { publish: category.published },
        { tenant }
      )
    },
    [tenant]
  )

  /** `publish` is sent only when the patch sets `published`. */
  const patchCategory = useCallback(
    (category: Partial<Category>): Promise<unknown> => {
      if (!tenant) return Promise.reject(NO_TENANT)
      return patchCategoryCall(
        category.id as string,
        category as CategoryPatch,
        { publish: category.published },
        { tenant }
      )
    },
    [tenant]
  )

  const getCategoriesPaginated = useCallback(
    (
      paginationParams: Partial<PaginationProps>,
      type?: CategoryType,
      showRoots?: boolean,
      showUnpublished?: boolean
    ) => {
      if (!tenant) return Promise.reject(NO_TENANT)
      return listCategoriesCall(
        toCategoryListParams(
          paginationParams,
          type,
          showRoots,
          showUnpublished
        ),
        { tenant }
      ) as Promise<{ values: Category[]; totalRecords: number }>
    },
    [tenant]
  )

  /** Creates the category and resolves to its id. */
  const createCategory = useCallback(
    async (categoryData: Partial<Category>): Promise<string> => {
      if (!tenant) return Promise.reject(NO_TENANT)
      const { id } = await createCategoryCall(
        categoryData as CategoryCreate,
        { publish: categoryData.published },
        { tenant }
      )
      return id
    },
    [tenant]
  )

  const deleteCategory = useCallback(
    (categoryId: string, withSubcategories = true) => {
      if (!tenant) return Promise.reject(NO_TENANT)
      return deleteCategoryCall(categoryId, { withSubcategories }, { tenant })
    },
    [tenant]
  )

  return {
    getCategory,
    getCategoriesPaginated,
    getAllCategories,
    updateCategory,
    patchCategory,
    createCategory,
    deleteCategory,
  }
}
