import { useCallback } from 'react'
import { calculateTaxCall, getTaxCall } from '@emporix/api-calls/next'
import { Tax } from '../../models/Taxes.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/**
 * The two tax calls the quote preview makes: the tax of a country, for its
 * tax classes, and the gross price of a net price.
 */
export const useTaxesApi = () => {
  const { tenant } = useDashboardContext()

  const getTax = useCallback(
    async (taxLocationCode: string): Promise<Tax> => {
      if (!tenant) {
        return Promise.reject('No tenant provided')
      }
      return getTaxCall(taxLocationCode, { tenant }) as unknown as Promise<Tax>
    },
    [tenant]
  )

  /**
   * The gross price of a net `price` in `country` for `taxClass`. Without
   * either, or when the service returns no gross price, the price itself.
   */
  const calculateTax = useCallback(
    async (
      price: number,
      country?: string,
      taxClass?: string
    ): Promise<number> => {
      if (!tenant || !country || !taxClass) {
        return price
      }
      const response = await calculateTaxCall(
        {
          input: {
            targetLocation: { countryCode: country },
            targetTaxClass: taxClass,
            includesTax: false,
            price,
          },
        },
        { tenant }
      )
      return response?.output?.grossPrice ?? price
    },
    [tenant]
  )

  return { getTax, calculateTax }
}
