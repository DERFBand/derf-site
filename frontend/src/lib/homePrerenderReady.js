/**
 * Whether the homepage may be snapshotted for SEO (Playwright prerender).
 *
 * @param {object} state Catalog fetch state from the homepage.
 * @param {boolean} state.homeLoading
 * @param {boolean} state.mediaLoading
 * @param {boolean} state.songsLoading
 * @param {boolean} state.homeFailed
 * @param {object|null|undefined} state.home Resolved home payload, or null before/after failure.
 * @returns {boolean}
 */
export function isHomePrerenderReady({
  homeLoading,
  mediaLoading,
  songsLoading,
  homeFailed,
  home,
}) {
  if (homeLoading || mediaLoading || songsLoading) return false
  if (homeFailed) return true
  return home !== null
}