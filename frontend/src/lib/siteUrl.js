export const SITE_ORIGIN = 'https://derfband.com'

/** Canonical public site origin for metadata and JSON-LD. */
export function resolveSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL
  if (configured) {
    return configured.replace(/\/$/, '')
  }
  return SITE_ORIGIN
}