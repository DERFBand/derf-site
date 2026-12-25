import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import {
  DEFAULT_LOCALE,
  listPublicUrlPaths,
  localizedPath,
  SITE_LOCALES,
} from './catalog-urls.mjs'

const HUB_SEGMENTS = new Set(['', 'music', 'shows', 'media', 'press', 'forum'])
const CATALOG_FILES = ['events.json', 'forum_thread_ids.json', 'songs.json']

export function mirrorPath(urlPath) {
  if (urlPath === '/' || urlPath === '') return 'index.html'
  const withoutSlash = urlPath.replace(/^\//, '').replace(/\/$/, '')
  return path.join(withoutSlash, 'index.html')
}

export function computeCatalogDigest(catalogDir) {
  const hash = crypto.createHash('sha256')
  for (const name of CATALOG_FILES) {
    const file = path.join(catalogDir, name)
    hash.update(name)
    if (fs.existsSync(file)) {
      hash.update(fs.readFileSync(file))
    }
  }
  return hash.digest('hex')
}

export function hubUrlPaths() {
  const hubs = ['/', '/music', '/shows', '/media', '/press', '/forum']
  const paths = []
  for (const locale of SITE_LOCALES) {
    for (const pagePath of hubs) {
      paths.push(localizedPath(pagePath, locale, DEFAULT_LOCALE))
    }
  }
  return paths
}

export function isHubUrlPath(urlPath) {
  const normalized = urlPath === '' ? '/' : urlPath.replace(/\/$/, '') || '/'
  if (normalized === '/') return true
  const parts = normalized.replace(/^\//, '').split('/').filter(Boolean)
  if (parts.length === 1) {
    if (SITE_LOCALES.includes(parts[0])) return true
    if (HUB_SEGMENTS.has(parts[0])) return true
  }
  if (parts.length === 2 && SITE_LOCALES.includes(parts[0]) && HUB_SEGMENTS.has(parts[1])) {
    return true
  }
  return false
}

export function snapshotExists(outDir, urlPath) {
  return fs.existsSync(path.join(outDir, mirrorPath(urlPath)))
}

/**
 * @param {string[]} allPaths
 * @param {{ buildId: string, catalogDigest: string, incremental: boolean, outDir: string, state: object|null }} options
 */
export function planPrerenderPaths(allPaths, options) {
  const { buildId, catalogDigest, incremental, outDir, state } = options
  if (!incremental) return [...allPaths]

  const hubSet = new Set(hubUrlPaths())
  const digestChanged = !state || state.catalogDigest !== catalogDigest
  const buildChanged = !state || state.buildId !== buildId

  return allPaths.filter((urlPath) => {
    if (hubSet.has(urlPath) || isHubUrlPath(urlPath)) {
      return buildChanged || !snapshotExists(outDir, urlPath)
    }
    if (digestChanged) return true
    return !snapshotExists(outDir, urlPath)
  })
}

export { listPublicUrlPaths }