import { resolveSiteUrl } from './siteUrl'

export const BAND_VISIBLE_NAME = 'D.E.R.F.'
export const BAND_SEARCH_NAME = 'DERF'
export const BAND_HOME_CITY = 'Saint Petersburg'
export const BAND_GENRES = [
  'Heavy metal',
  'Doom metal',
  'Thrash metal',
  'Industrial metal',
  'Gothic metal',
]

export function sameAsFromSiteLinks(links) {
  if (!Array.isArray(links)) return []
  return links.map((link) => link.url).filter(Boolean)
}

export function buildMusicGroupJsonLd({ sameAs, siteUrl = resolveSiteUrl() } = {}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'MusicGroup',
    name: BAND_VISIBLE_NAME,
    alternateName: BAND_SEARCH_NAME,
    url: siteUrl,
    genre: BAND_GENRES,
    location: {
      '@type': 'Place',
      name: BAND_HOME_CITY,
      address: {
        '@type': 'PostalAddress',
        addressLocality: BAND_HOME_CITY,
      },
    },
    sameAs: sameAs || [],
  }
}

function musicGroupPerformer(siteUrl) {
  return {
    '@type': 'MusicGroup',
    name: BAND_VISIBLE_NAME,
    alternateName: BAND_SEARCH_NAME,
    url: siteUrl,
  }
}

function buildEventLocation(event) {
  const parts = [event.venue, event.city].filter(Boolean)
  if (!parts.length) return undefined
  return {
    '@type': 'Place',
    name: event.venue || event.city,
    address: event.city
      ? {
          '@type': 'PostalAddress',
          addressLocality: event.city,
        }
      : undefined,
  }
}

export function buildMusicEventJsonLd(event, { siteUrl = resolveSiteUrl() } = {}) {
  if (!event?.title || !event?.start_at) return null
  const location = buildEventLocation(event)
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'MusicEvent',
    name: event.title,
    startDate: event.start_at,
    eventStatus: event.is_cancelled
      ? 'https://schema.org/EventCancelled'
      : 'https://schema.org/EventScheduled',
    performer: musicGroupPerformer(siteUrl),
    url: event.id ? `${siteUrl}/shows/${event.id}` : `${siteUrl}/shows`,
  }
  if (location) payload.location = location
  if (event.ticket_url) payload.offers = { '@type': 'Offer', url: event.ticket_url }
  return payload
}

export function buildMusicEventsGraph(events, options = {}) {
  const items = (events || [])
    .map((event) => buildMusicEventJsonLd(event, options))
    .filter(Boolean)
  if (!items.length) return null
  return {
    '@context': 'https://schema.org',
    '@graph': items,
  }
}