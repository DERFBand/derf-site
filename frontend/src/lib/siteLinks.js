/**
 * @param {Array<{ key?: string, url?: string, label?: string }>|null|undefined} links
 * @param {string} key
 */
export function siteLinkByKey(links, key) {
  if (!Array.isArray(links)) return null
  return links.find((link) => link.key === key) || null
}
