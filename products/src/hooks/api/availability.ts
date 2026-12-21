import { useCallback } from 'react'
import {
  createAvailabilityCall,
  searchAvailabilitiesCall,
  upsertAvailabilityCall,
  type AvailabilityCreate,
  type AvailabilityUpsert,
} from '@emporix/api-calls/next'
import { Availability } from '../../models/Availability.model'
import { useDashboardContext } from '../../context/Dashboard.context'

/** The availability calls of the product's availability tab. */
export const useAvailabilityApi = () => {
  const { tenant } = useDashboardContext()

  /** The product's availabilities on every site: one search, as MD's call read it. */
  const getAllAvailabilities = useCallback(
    async (productId: string): Promise<Availability[]> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      const { values } = await searchAvailabilitiesCall(
        [productId],
        undefined,
        { tenant }
      )
      return values as unknown as Availability[]
    },
    [tenant]
  )

  const updateProductAvailability = useCallback(
    async (
      productId: string,
      site: string,
      availability: Availability
    ): Promise<void> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      await upsertAvailabilityCall(
        productId,
        site,
        availability as unknown as AvailabilityUpsert,
        { tenant }
      )
    },
    [tenant]
  )

  const createProductAvailability = useCallback(
    async (
      productId: string,
      site: string,
      availability: Availability
    ): Promise<void> => {
      if (!tenant) {
        return Promise.reject('no tenant')
      }
      await createAvailabilityCall(
        productId,
        site,
        availability as unknown as AvailabilityCreate,
        { tenant }
      )
    },
    [tenant]
  )

  return {
    getAllAvailabilities,
    updateProductAvailability,
    createProductAvailability,
  }
}
