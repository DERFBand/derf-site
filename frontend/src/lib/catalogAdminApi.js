import { api } from './api'

export function fetchCatalogResources() {
  return api.get('/api/v1/admin/catalog/resources').then((response) => response.data.resources || [])
}

export function fetchCatalogItems(resource) {
  return api.get(`/api/v1/admin/catalog/${resource}`).then((response) => response.data || [])
}

export function fetchCatalogItem(resource, itemId) {
  return api.get(`/api/v1/admin/catalog/${resource}/${itemId}`).then((response) => response.data)
}

export function createCatalogItem(resource, payload) {
  return api.post(`/api/v1/admin/catalog/${resource}`, payload).then((response) => response.data)
}

export function updateCatalogItem(resource, itemId, payload) {
  return api
    .patch(`/api/v1/admin/catalog/${resource}/${itemId}`, payload)
    .then((response) => response.data)
}

export function deleteCatalogItem(resource, itemId) {
  return api.delete(`/api/v1/admin/catalog/${resource}/${itemId}`)
}

export function importCatalogFromJson() {
  return api.post('/api/v1/admin/catalog/import').then((response) => response.data)
}

export const CATALOG_RESOURCE_LABELS = {
  events: 'Events',
  songs: 'Songs',
  releases: 'Releases',
  press: 'Press',
  media: 'Media rows',
  'site-links': 'Site links',
  'site-settings': 'Site settings',
}

export function newCatalogItemTemplate(resource) {
  const token = Date.now().toString(36)
  const templates = {
    events: {
      title: 'New concert',
      venue: 'Venue',
      city: 'City',
      start_at: '2099-12-31T20:00:00',
      source_url: `https://example.com/event-${token}`,
      translations: { en: { title: 'New concert' } },
    },
    songs: {
      slug: `new-song-${token}`,
      title: 'New song',
      sort_order: 9990,
    },
    releases: {
      slug: `new-release-${token}`,
      title: 'New release',
      sort_order: 9990,
      release_date: '2099-01-01T00:00:00',
      descriptions: { en: 'Description' },
    },
    press: {
      url: `https://example.com/press-${token}`,
      kind: 'article',
      translations: { en: { title: 'Press item' } },
    },
    media: {
      media_type: 'photo',
      source: 'local',
      url: `/assets/new-${token}.jpg`,
      title: 'New media',
      is_featured: false,
    },
    'site-links': {
      key: `link_${token}`,
      label: 'Link',
      url: `https://example.com/${token}`,
      sort_order: 9990,
    },
    'site-settings': {
      key: `setting_${token}`,
      value: 'value',
      lang: 'en',
    },
  }
  return templates[resource] || {}
}

export function catalogRowLabel(resource, row) {
  if (!row) return ''
  if (resource === 'site-links') return row.key || row.label
  if (resource === 'site-settings') return `${row.key} (${row.lang || '?'})`
  return row.title || row.slug || row.url || row.key || String(row.id)
}