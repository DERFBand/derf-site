import { API_BASE_URL } from './api'

const REQUEST_TIMEOUT_MS = 20000

/** Server-only base URL for SSG/ISR (deploy sets localhost during next build). */
function catalogApiBaseUrl() {
  return process.env.CATALOG_API_BASE_URL || API_BASE_URL
}

export const CATALOG_REVALIDATE_SECONDS = 300
export const CATALOG_FAILED_REVALIDATE_SECONDS = 60

async function loadCatalogSeedFallback(path, params) {
  const { loadCatalogSeed, seedCatalogAvailable } = await import('./catalogSeed.server')
  if (!seedCatalogAvailable()) {
    throw new Error('Catalogue API failed and backend/catalog is unavailable')
  }
  return loadCatalogSeed(path, params)
}

async function fetchCatalog(path, params = {}) {
  const url = new URL(path, catalogApiBaseUrl())
  for (const [key, value] of Object.entries(params)) {
    if (value != null && value !== '') url.searchParams.set(key, String(value))
  }
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`)
    return response.json()
  } catch (error) {
    return loadCatalogSeedFallback(path, params)
  }
}

export async function loadHomeContent(lang) {
  return fetchCatalog('/api/v1/content/home', { lang })
}

export async function loadMediaList(params = {}) {
  const data = await fetchCatalog('/api/v1/media/list', params)
  return data || []
}

export async function loadReleases(lang) {
  const data = await fetchCatalog('/api/v1/content/releases', { lang })
  return data || []
}

export async function loadSongs(lang) {
  const data = await fetchCatalog('/api/v1/content/songs', { lang })
  return data || []
}

export async function loadPressItems(lang) {
  const data = await fetchCatalog('/api/v1/content/press', { lang })
  return data || []
}

export async function loadEvents(lang) {
  const data = await fetchCatalog('/api/v1/events', { lang })
  return data || []
}

export async function loadSiteLinks(lang) {
  const data = await fetchCatalog('/api/v1/content/links', { lang })
  return data || []
}

export async function loadFeaturedMedia(lang) {
  return loadMediaList({ featured_only: true, lang })
}

export async function loadSortedMedia(lang) {
  const { sortMedia } = await import('./mediaOrder')
  const data = await loadMediaList({ lang })
  return sortMedia(data || [])
}

export async function loadMusicCatalog(lang) {
  const [releases, songs] = await Promise.all([loadReleases(lang), loadSongs(lang)])
  return { releases, songs }
}

/** @param {boolean} failed */
export function buildCatalogStaticResult(translations, catalogLang, payload, failed = false) {
  return {
    props: {
      ...translations,
      catalogLang,
      ...payload,
    },
    revalidate: failed ? CATALOG_FAILED_REVALIDATE_SECONDS : CATALOG_REVALIDATE_SECONDS,
  }
}