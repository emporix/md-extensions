import type { Media, Product, ProductType } from '../models/Category.model'
import type Localized from '../models/Localized.model'
import type { Mixins } from '../models/Mixins.model'

/** The API sends each medium's content type; the Media model leaves it out. */
type MediaWithType = Media & { contentType?: string }

/**
 * A row of the products table, as the package root's `ProductRow` built it.
 * The root marks it a dashboard view model with no `./next` replacement, so
 * it lives here now.
 */
export interface ProductRow {
  id: string
  imageUrl: string | null
  name: string
  code: string
  productType: ProductType
  ref: {
    localizedName: Localized
    id: string
  }
  price: string
  mixins: Mixins
  metadata?: {
    createdAt?: string
  }
  missingProduct?: boolean
  vendorName: string
}

/** A price for display, `--` without a currency or value, as the root formatted it. */
export const formatCurrency = (
  currency: string | undefined,
  value: number | undefined,
  locale = 'en',
  nullText = '--'
): string => {
  if (value === undefined || !currency) return nullText
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return nullText
  }
}

/**
 * The table row of a product with its price: the first image (media can also
 * hold PDFs or videos), the first name translation and the formatted price,
 * as the package root's `mapProductToProductRow` did.
 */
export const mapProductToProductRow = (
  product: Product,
  price: number,
  currency: string
): ProductRow => {
  const imageMedia = (product.media as MediaWithType[] | undefined)?.find(
    (media) => !media.contentType || media.contentType.startsWith('image/')
  )
  return {
    id: product.id || '',
    ref: {
      localizedName: product.name,
      id: product.id || '',
    },
    code: product.code,
    productType: product.productType,
    imageUrl: imageMedia ? imageMedia.url : null,
    name: product.name ? Object.values(product.name)[0] : '-',
    price: formatCurrency(currency, price),
    mixins: product.mixins,
    metadata: {
      createdAt: product?.metadata?.createdAt,
    },
    vendorName: product?.vendor?.name,
  }
}
