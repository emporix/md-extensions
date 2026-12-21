import type { Metadata } from './Metadata.model'
import type { Mixins } from './Mixins.model'

/**
 * A product's availability on one site, as the package root typed it. The
 * availability tab edits these fields; the hook casts at the `./next` calls.
 */
export type DistributionChannel = 'ASSORTMENT' | 'HOME_DELIVERY' | 'PICKUP'

export interface AvailabilityMetadata extends Metadata {
  mixins?: Record<string, string>
}

export interface Availability {
  id: string
  site: string
  stockLevel: number
  available: boolean
  productId: string
  popularity: number
  createdAt: string
  modifiedAt: string
  distributionChannel: DistributionChannel
  metadata?: AvailabilityMetadata
  mixins?: Mixins
  bundleAvailabilities?: Availability[]
}
