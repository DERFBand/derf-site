import { DEFAULT_LOCALE, localizedPath, SITE_LOCALES } from './locale'
import { isSongSlug } from './songSlug'

const SITE_ORIGIN = 'https://derfband.com'

const PUBLIC_PATHS = ['/', '/music', '/shows', '/media', '/press', '/forum', '/chat']

const RECORD_ID = /^\d+$/

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function recordPath(prefix, record) {
  const id = record?.id
  if (id == null || !RECORD_ID.test(String(id))) return null
  return `${prefix}/${id}`
}

function songPath(song) {
  const slug = song?.slug
  if (!isSongSlug(slug)) return null
  return `/music/${slug}`
}

function sitemapPaths(events, threads, songs) {
  const paths = [...PUBLIC_PATHS]
  events.forEach((event) => {
    const path = recordPath('/shows', event)
    if (path) paths.push(path)
  })
  threads.forEach((thread) => {
    const path = recordPath('/forum', thread)
    if (path) paths.push(path)
  })
  songs.forEach((song) => {
    const path = songPath(song)
    if (path) paths.push(path)
  })
  return paths
}

function absoluteUrl(path, locale) {
  return `${SITE_ORIGIN}${localizedPath(path, locale, DEFAULT_LOCALE)}`
}

export function buildRobotsTxt() {
  return ['User-agent: *', 'Allow: /', `Sitemap: ${SITE_ORIGIN}/sitemap.xml`, ''].join('\n')
}

export function buildSitemapXml({ events = [], threads = [], songs = [] } = {}) {
  const paths = sitemapPaths(events, threads, songs)
  const urls = []
  SITE_LOCALES.forEach((locale) => {
    paths.forEach((path) => {
      urls.push(`  <url><loc>${escapeXml(absoluteUrl(path, locale))}</loc></url>`)
    })
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}
