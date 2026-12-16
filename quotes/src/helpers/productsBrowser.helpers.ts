import type { ProductsBrowserQuery } from '@emporix/component-library'
import type Localized from '../models/Localized.model'
import type { Product } from '../models/Product.model'
import type { ProductRow } from '../models/ProductRow.model'

type GetLocalizedValue = (value: Localized | string | undefined) => string

type Filters = ProductsBrowserQuery['filters']

/**
 * A product as the Products tab picker lists and picks it: the row of MD
 * `syncPaginatedProductsRows` without prices (the picker has no price
 * column), named in the content language as MD's name column showed it. The
 * component library's browser shows `name` as it is. The image is the first
 * image media, as the package's old `mapProductToProductRow` picked it.
 */
export const toQuoteProductRow = (
  product: Product,
  getName: GetLocalizedValue
): ProductRow => {
  if (!product.id) {
    throw new Error('no product id')
  }
  const image = product.media?.find(
    ({ contentType }) => !contentType || contentType.startsWith('image/')
  )
  return {
    id: product.id,
    code: product.code,
    name: getName(product.name),
    imageUrl: image?.url ?? null,
    productType: product.productType,
    price: '--',
    ref: { id: product.id, localizedName: product.name as Localized },
  }
}

/**
 * The query's filters narrowed to `categoryIds`, the category picked in the
 * tree and every category below it, as the package's old
 * `withCategoryScope` did. `fromDataTableState` turns the list into the
 * `categoryIds:(a,b)` filter of the product list.
 */
export const withCategoryScope = (
  filters: Filters,
  categoryIds: readonly string[]
): Filters =>
  categoryIds.length === 0
    ? filters
    : {
        ...(filters ?? {}),
        categoryIds: { value: [...categoryIds], matchMode: 'in' },
      }

/** True when both lists hold the same ids, whatever their order. */
export const hasSameIds = (
  first: readonly { id: string }[],
  second: readonly { id: string }[]
): boolean => {
  const firstIds = new Set(first.map((item) => item.id))
  const secondIds = new Set(second.map((item) => item.id))
  return (
    firstIds.size === secondIds.size &&
    [...firstIds].every((id) => secondIds.has(id))
  )
}
