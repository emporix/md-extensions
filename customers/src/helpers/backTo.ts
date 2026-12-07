const isOtherSite = (backTo: string): boolean => {
  // Browsers read `\` as `/` and drop tabs and newlines when they resolve a
  // URL, so `/\evil.example` would leave this site: such values never count.
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(backTo)) {
    return true
  }
  try {
    return (
      new URL(backTo, window.location.origin).origin !== window.location.origin
    )
  } catch {
    return true
  }
}

/**
 * Whether a `backTo` leads to a screen of another module: a path on this
 * origin with a hash route (`/apps/management/returns#/add`). A value that
 * resolves to another site never counts, so the parameter cannot send the
 * user away from the application.
 */
export const isHostBackTo = (backTo: string): boolean =>
  backTo.startsWith('/') && backTo.includes('#') && !isOtherSite(backTo)

/** Whether a `backTo` is a route of this remote (no hash, no other site). */
export const isRemoteBackTo = (backTo: string): boolean =>
  !backTo.includes('#') && !isOtherSite(backTo)
