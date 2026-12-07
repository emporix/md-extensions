/** Hash-relative paths inside the federated remote (HashRouter). */
export const MODULE_ROOT = '/'

export const returnsListPath = () => MODULE_ROOT

export const returnAddPath = () => '/add'

export const returnDetailPath = (returnId: string) => `/${returnId}`

/**
 * Host-owned routes with no equivalent inside this remote. Navigating to them
 * has to leave the remote via `window.location.assign` — see
 * playbook decision 2026-08-05 (Brands media tiles).
 */
export const HOST_CUSTOMER_PATH = (customerId: string) =>
  `/apps/management/customers/${customerId}`

/**
 * A customer in the customers remote, in its hash form (the remote routes
 * with a HashRouter), with a `backTo` that its Back button returns to.
 */
export const hostCustomerUrl = (customerId: string, backTo: string) =>
  `/apps/management/customers#/${encodeURIComponent(
    customerId
  )}?backTo=${encodeURIComponent(backTo)}`

/** This screen's host URL, hash route included, as a `backTo` target. */
export const currentHostUrl = () =>
  `${window.location.pathname}${window.location.search}${window.location.hash}`

// Keep the host pathname form during rollout: md-extensions merges (and
// redeploys returns) before the MD host switches Orders to the remote. The
// host PR redirects `/orders/:id` → `/orders#/:id` once Mode A is live.
export const HOST_ORDER_PATH = (orderId: string) =>
  `/apps/management/orders/${orderId}`
