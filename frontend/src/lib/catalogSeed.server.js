import fs from 'fs'
import path from 'path'

import { selectHomeFeaturedMedia } from './homeFeaturedMedia.server'
import { isUpcomingShow } from './showTime'

const DEFAULT_UPLOADED_AT = '2020-01-01T00:00:00+00:00'

function catalogDir() {
  return path.join(process.cwd(), '..', 'backend', 'catalog')
}

export function seedCatalogAvailable() {
  try {
    return fs.existsSync(path.join(catalogDir(), 'media.json'))
  } catch {
    return false
  }
}

function readSeed(name) {
  const file = path.join(catalogDir(), name)
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function readConstants() {
  try {
    return readSeed('constants.json')
  } catch {
    return {}
  }
}

function withRowIds(rows, { startId = 1 } = {}) {
  return (rows || []).map((row, index) => ({
    id: row.id ?? startId + index,
    ...row,
  }))
}

function localizeEvent(event, lang) {
  const { translations, ...base } = event
  const localized = translations?.[lang] || translations?.en
  if (!localized) return { ...base, translations }
  return { ...base, ...localized, translations }
}

function localizeEvents(events, lang) {
  return withRowIds(events).map((event) => localizeEvent(event, lang))
}

function localizeRelease(release, lang) {
  const description = release.descriptions?.[lang] || release.descriptions?.en || null
  const { descriptions, sort_order, ...base } = release
  return {
    ...base,
    description,
  }
}

function localizeReleases(releases, lang) {
  return withRowIds(releases).map((release) => localizeRelease(release, lang))
}

function localizeSongs(songs, lang) {
  return withRowIds(songs).filter((song) => !lang || !song.language || song.language === lang)
}

function normalizeMediaRows(rows) {
  return withRowIds(rows).map((row) => ({
    uploaded_at: row.uploaded_at || DEFAULT_UPLOADED_AT,
    ...row,
  }))
}

function releaseNewMaxAgeDays() {
  const raw = Number(readConstants().release_new_max_age_days)
  return raw >= 1 ? raw : 90
}

function isReleaseNew(releaseDate, now = new Date()) {
  if (!releaseDate) return false
  const text = String(releaseDate).replace(/Z$/, '+00:00')
  const moment = new Date(text)
  if (Number.isNaN(moment.getTime())) return false
  const ageMs = now.getTime() - moment.getTime()
  return ageMs >= 0 && ageMs <= releaseNewMaxAgeDays() * 24 * 60 * 60 * 1000
}

function pickLatestNewRelease(releases, now = new Date()) {
  for (const item of releases) {
    if (isReleaseNew(item.release_date, now)) return item
  }
  return null
}

const VK_SOURCE = 'VK'
const EXTERNAL_PRESS_KINDS = new Set(['interview', 'review'])

function selectHomePressItems(items, limit = 4) {
  if (!items?.length) return []
  if (!items.some((item) => item.source !== VK_SOURCE && EXTERNAL_PRESS_KINDS.has(item.kind))) {
    return items.slice(0, limit)
  }
  const external = []
  const vkArticles = []
  for (const item of items) {
    if (item.source !== VK_SOURCE && EXTERNAL_PRESS_KINDS.has(item.kind)) external.push(item)
    else if (item.kind === 'article' && item.source === VK_SOURCE) vkArticles.push(item)
  }
  const tagged = new Set([...external, ...vkArticles])
  const middle = items.filter((item) => !tagged.has(item))
  return [...external, ...middle, ...vkArticles].slice(0, limit)
}

export function seedMediaList({ featured_only: featuredOnly = false, lang: _lang } = {}) {
  const media = normalizeMediaRows(readSeed('media.json'))
  if (!featuredOnly) return media
  const events = readSeed('events.json')
  return selectHomeFeaturedMedia(events, media)
}

export function seedReleases(lang) {
  return localizeReleases(readSeed('releases.json'), lang)
}

export function seedSongs(lang) {
  return localizeSongs(readSeed('songs.json'), lang)
}

export function seedPress(lang) {
  const rows = withRowIds(readSeed('press.json'))
  return rows
}

export function seedEvents(lang) {
  return localizeEvents(readSeed('events.json'), lang)
}

export function seedSiteLinks(lang) {
  const rows = withRowIds(readSeed('site_links.json'))
  return rows.filter((link) => !lang || !link.lang || link.lang === lang)
}

export function seedHomeContent(lang, now = new Date()) {
  const releases = seedReleases(lang)
  const events = seedEvents(lang)
  const allMedia = seedMediaList({ lang })
  const media = selectHomeFeaturedMedia(events, allMedia, { now })
  const press = seedPress(lang)
  const siteLinks = seedSiteLinks(lang)
  const picked = pickLatestNewRelease(releases, now)
  const upcoming = events.filter(
    (event) => isUpcomingShow(event.start_at, now) && !event.is_cancelled,
  )
  return {
    latest_release: picked,
    next_event: upcoming[0] || null,
    upcoming_events: upcoming.slice(0, 5),
    featured_media: media.slice(0, 6),
    press_items: selectHomePressItems(press),
    site_links: siteLinks,
  }
}

const SEED_BY_PATH = {
  '/api/v1/content/home': (params) => seedHomeContent(params.lang),
  '/api/v1/media/list': (params) => seedMediaList(params),
  '/api/v1/content/releases': (params) => seedReleases(params.lang),
  '/api/v1/content/songs': (params) => seedSongs(params.lang),
  '/api/v1/content/press': (params) => seedPress(params.lang),
  '/api/v1/events': (params) => seedEvents(params.lang),
  '/api/v1/content/links': (params) => seedSiteLinks(params.lang),
}

/**
 * @param {string} apiPath pathname such as `/api/v1/media/list`
 * @param {Record<string, string | undefined>} params query params
 */
export function loadCatalogSeed(apiPath, params = {}) {
  const loader = SEED_BY_PATH[apiPath]
  if (!loader) {
    throw new Error(`No catalogue seed loader for ${apiPath}`)
  }
  return loader(params)
}