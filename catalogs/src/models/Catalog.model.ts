import type { fetchCatalog } from '@emporix/api-calls'
import type Localized from './Localized.model'
import type { Mixins } from './Mixins.model'

/**
 * A catalog of the Catalog Service. The type comes from the api-calls
 * signature of `fetchCatalog`; the package has exported a `Catalog` model as
 * well since 1.6.0.
 */
type ApiCatalog = Awaited<ReturnType<typeof fetchCatalog>>

/**
 * api-calls declares `mixins` / `metadata.mixins` since 1.10.0; the local type
 * keeps them explicit. The Catalog Service replaces
 * `mixins` / `metadata.mixins` on PUT, so a save must send the loaded ones
 * back; `toCatalogPayload` does that by spreading the loaded catalog.
 */
export type Catalog = Omit<ApiCatalog, 'metadata'> & {
  metadata: ApiCatalog['metadata'] & {
    /** Mixin schema URLs by name. */
    mixins?: Record<string, string>
  }
  /** Mixin values by name. */
  mixins?: Mixins
}

export type CatalogFormFields = {
  id: string
  name: Localized
  description: Localized
  categoryIds: string[]
  publishedSites: string[]
  visibleFrom: string | null
  visibleTo: string | null
  visible: boolean
}

/**
 * Form values for a loaded catalog, or MD's defaults for a new one
 * (`visibility.visible = false`, everything else empty).
 */
export const createCatalogForm = (catalog?: Catalog): CatalogFormFields => ({
  id: catalog?.id ?? '',
  name: catalog?.name ?? {},
  description: catalog?.description ?? {},
  categoryIds: catalog?.categoryIds ?? [],
  publishedSites: catalog?.publishedSites ?? [],
  visibleFrom: catalog?.visibility?.from || null,
  visibleTo: catalog?.visibility?.to || null,
  visible: catalog?.visibility?.visible ?? false,
})

/**
 * A name in at least one language. MD marked the name required but did not
 * enforce it.
 */
export const hasName = (name: Localized | undefined): boolean =>
  !!name && Object.values(name).some((value) => !!value?.trim())

/**
 * Body for create and update: the loaded catalog with the form values on
 * top, so fields the form does not edit (`code`, `metadata`) are sent back as
 * loaded, as MD did. An empty visibility date is left out instead of being
 * replaced by "now".
 */
export const toCatalogPayload = (
  form: CatalogFormFields,
  loaded?: Catalog
): Catalog => {
  const visibility: Catalog['visibility'] = {
    visible: form.visible,
  } as Catalog['visibility']
  if (form.visibleFrom) visibility.from = form.visibleFrom
  if (form.visibleTo) visibility.to = form.visibleTo

  const payload = {
    ...(loaded ?? {}),
    name: form.name,
    description: form.description,
    categoryIds: form.categoryIds,
    publishedSites: form.publishedSites,
    visibility,
  } as Catalog
  const id = loaded?.id ?? form.id.trim()
  if (id) payload.id = id
  else delete (payload as Partial<Catalog>).id
  return payload
}

/**
 * Body for saving one mixin tab: the loaded catalog with that mixin replaced
 * as a whole and its schema URL set. The Catalog Service replaces `mixins` /
 * `metadata.mixins` on PUT, so a field cleared in the tab is gone after the
 * save, while every other mixin (the AI provenance one included) and every
 * other field go back as loaded.
 */
export const toCatalogMixinPayload = (
  loaded: Catalog,
  key: string,
  value: Mixins,
  schemaUrl: string
): Catalog => ({
  ...loaded,
  mixins: { ...loaded.mixins, [key]: value },
  metadata: {
    ...loaded.metadata,
    mixins: { ...loaded.metadata?.mixins, [key]: schemaUrl },
  },
})

/** MD "Published to": one site code, a count for several, `-` for none. */
export const publishedToLabel = (
  publishedSites: string[] | undefined,
  formatCount: (size: number) => string
): string => {
  if (!publishedSites?.length) return '-'
  if (publishedSites.length === 1) return publishedSites[0]
  return formatCount(publishedSites.length)
}
