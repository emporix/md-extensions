import type { Mixins } from './Mixins.model'

export interface Brand {
  id?: string
  cloudinaryUrl?: string
  description?: string
  image?: string
  name?: string
  // Mirrors @emporix/api-calls' Brand metadata shape (fields are required
  // there), so brands can be passed straight into its call signatures.
  metadata?: {
    createdAt: string
    modifiedAt: string
    version: number
    /** Mixin schema URLs by name; saves send them back as loaded. */
    mixins?: Record<string, string>
  }
  /** Mixin values by name; saves send them back as loaded. */
  mixins?: Mixins
}

/** Fields editable on the Brand details form. */
export interface BrandFormFields {
  name: string
  description: string
}

export const createBrandForm = (brand?: Brand): BrandFormFields => ({
  name: brand?.name ?? '',
  description: brand?.description ?? '',
})

/**
 * Body for create and update: the loaded brand with the form values on top.
 * The brand service replaces `mixins` / `metadata.mixins` on PUT, so the loaded
 * ones must travel along unchanged (the form has no mixin editor).
 */
export const toBrandPayload = (
  loaded: Brand | undefined,
  data: BrandFormFields
): Brand => ({ ...loaded, ...data })
