import { useCallback } from 'react'
import {
  createPriceCall,
  deletePriceCall,
  getPriceCall,
  listPricesCall,
  upsertPriceCall,
  type PriceCreate,
  type PriceUpsert,
} from '@emporix/api-calls/next'
import { Price } from '../../models/Price.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** The price calls of the product's prices tab (Price Service v2). */
export const usePricesApi = () => {
  const { tenant } = useDashboardContext()

  /** The prices of the product: one page, as MD's call read it. */
  const getAllPricesForProduct = useCallback(
    async (productId: string): Promise<Price[]> => {
      if (!tenant) return Promise.reject('No tenant provided')
      const { values } = await listPricesCall({ itemId: productId }, { tenant })
      return values as unknown as Price[]
    },
    [tenant]
  )

  const getPrice = useCallback(
    (priceId: string): Promise<Price> => {
      if (tenant && priceId) {
        return getPriceCall(priceId, undefined, {
          tenant,
        }) as unknown as Promise<Price>
      } else {
        return Promise.reject('No tenant or price ID provided')
      }
    },
    [tenant]
  )

  /** Replaces the price; resolves to true once the API accepted it. */
  const editPrice = useCallback(
    async (price: Price): Promise<boolean> => {
      if (!tenant) return Promise.reject('no tenant')
      await upsertPriceCall(
        price.id as string,
        price as unknown as PriceUpsert,
        undefined,
        { tenant }
      )
      return true
    },
    [tenant]
  )

  /** Creates the price and resolves to its id. */
  const createPrice = useCallback(
    (price: Price): Promise<{ id: string }> => {
      if (!tenant) return Promise.reject('no tenant')
      return createPriceCall(price as unknown as PriceCreate, { tenant })
    },
    [tenant]
  )

  /** Deletes the price; resolves to true once the API accepted it. */
  const removePrice = useCallback(
    async (priceId: string): Promise<boolean> => {
      if (!tenant) return Promise.reject('no tenant')
      await deletePriceCall(priceId, { tenant })
      return true
    },
    [tenant]
  )

  return {
    createPrice,
    getAllPricesForProduct,
    getPrice,
    editPrice,
    removePrice,
  }
}
