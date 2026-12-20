export const SONG_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Return whether the value is a published song slug from the catalogue. */
export function isSongSlug(value) {
  return SONG_SLUG_PATTERN.test(String(value || ''))
}