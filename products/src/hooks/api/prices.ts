import { useCallback } from 'react'
import { searchPricesCall } from '@emporix/api-calls/next'
import { Product } from '../../models/Category.model'
import { Price } from '../../models/Price.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** The price reads the products table makes. */
export const usePriceApi = () => {
  const { tenant } = useDashboardContext()

  /**
   * The first price of each product, by product id: the main site as the
   * fallback, without tax, as the products table showed them.
   */
  const fetchPricesToMap = useCallback(
    async (products: Product[]): Promise<Map<string, Price>> => {
      if (!tenant) return Promise.reject('Missing args')
      const id2Price = new Map<string, Price>()
      const ids = products.map((product) => product.id || '')
      const prices = await searchPricesCall(
        { itemIds: ids, useFallback: true, includesTax: false },
        { expand: 'priceModel' },
        { tenant }
      )
      prices.forEach((priceResponse) => {
        id2Price.set(
          priceResponse.itemId,
          priceResponse.prices[0] as unknown as Price
        )
      })
      return id2Price
    },
    [tenant]
  )

  return { fetchPricesToMap }
}
