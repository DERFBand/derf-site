export const SONG_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Return whether the value is a published song slug from the catalogue. */
export function isSongSlug(value) {
  return SONG_SLUG_PATTERN.test(String(value || ''))
}

/** Return the public song-page path, or null when the slug is not published. */
export function songHref(value) {
  if (!isSongSlug(value)) return null
  return `/music/${value}`
}
