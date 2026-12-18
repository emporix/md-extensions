import type { ProductsBrowserRow } from '@emporix/component-library'
import type Localized from './Localized.model'

/**
 * A product as the Products tab lists, picks and saves it. The browser shows
 * the name (already in the content language), the id and the code; a picked
 * product becomes a quote item with its id and its names by language (`ref`).
 * Until the move to `@emporix/api-calls/next` this was the dashboard view
 * model `ProductRow` of the package root, which has no replacement there.
 */
export interface ProductRow extends ProductsBrowserRow {
  ref: {
    id: string
    localizedName: Localized
  }
}
