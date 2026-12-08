/** Customers the quote's customer dialog lists, as the legacy `getCustomers` does. */
export const CUSTOMER_TYPE_CLAUSE = 'type:("CUSTOMER" OR missing)'

/**
 * `q` clause for customers that belong to the site: owned by it, or with no
 * owning site (customers created before the tenant switched to `SITE`).
 */
export const siteCustomerClause = (siteCode: string) =>
  `siteCode:(${JSON.stringify(siteCode)} OR missing)`

/**
 * Whether a customer may be on a quote for `siteCode` in `SITE` scope: it has
 * no owning site, or that site is `siteCode`.
 */
export const belongsToSite = (
  customerSiteCode: string | null | undefined,
  siteCode: string | undefined
) => !customerSiteCode || customerSiteCode === siteCode
