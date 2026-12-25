import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = path.resolve(__dirname, '../..')
export const CATALOG_DIR = path.join(REPO_ROOT, 'backend/catalog')
export const SITE_ORIGIN = 'https://derfband.com'
export const SITE_LOCALES = ['de', 'en-GB', 'ru', 'fr']
export const DEFAULT_LOCALE = 'en-GB'

const PUBLIC_PATHS = ['/', '/music', '/shows', '/media', '/press', '/forum']
const RECORD_ID = /^\d+$/

export function readJson(name) {
  const file = path.join(CATALOG_DIR, name)
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

export function localizedPath(asPath, locale, defaultLocale = DEFAULT_LOCALE) {
  const pathname = asPath.startsWith('/') ? asPath : `/${asPath}`
  const prefix = locale === defaultLocale ? '' : `/${locale}`
  return pathname === '/' ? prefix || '/' : `${prefix}${pathname}`
}

export function absoluteLocalizedUrl(asPath, locale) {
  return `${SITE_ORIGIN}${localizedPath(asPath, locale)}`
}

function songHref(slug) {
  if (!slug || typeof slug !== 'string') return null
  const cleaned = slug.trim().toLowerCase()
  if (!cleaned) return null
  return `/music/${cleaned}`
}

function recordPath(prefix, record) {
  const id = record?.id
  if (id == null || !RECORD_ID.test(String(id))) return null
  return `${prefix}/${id}`
}

export function catalogRecordPaths() {
  const songs = readJson('songs.json')
  const events = readJson('events.json')
  const paths = [...PUBLIC_PATHS]
  events.forEach((event) => {
    const showPath = recordPath('/shows', event)
    if (showPath) paths.push(showPath)
  })
  songs.forEach((song) => {
    const musicPath = songHref(song?.slug)
    if (musicPath) paths.push(musicPath)
  })
  return paths
}

/** @param {string[]} [extraPaths] paths without locale prefix, e.g. /forum/12 */
export function listPublicUrlPaths(extraPaths = []) {
  const base = catalogRecordPaths()
  const merged = [...new Set([...base, ...extraPaths])]
  const urls = []
  for (const locale of SITE_LOCALES) {
    for (const pagePath of merged) {
      urls.push(localizedPath(pagePath, locale))
    }
  }
  return urls
}

export function pathToOutFile(root, urlPath) {
  const normalized = urlPath === '/' ? '/index' : urlPath.replace(/\/$/, '')
  return path.join(root, normalized === '/index' ? 'index.html' : `${normalized}.html`)
}