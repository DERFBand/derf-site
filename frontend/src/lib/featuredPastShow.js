/**
 * Pick a recent past concert that has a recording link when available.
 *
 * @param {Array<{ id?: number, title?: string, source_url?: string, start_at?: string }>|null|undefined} past
 */
export function pickFeaturedPastEvent(past) {
  if (!Array.isArray(past) || !past.length) return null
  return past.find((event) => event.source_url) || past[0]
}
