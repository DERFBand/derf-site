import { HERO_PHOTO_URL } from './heroPhoto'
import { DEFAULT_LOCALE, localizedPath } from './locale'
import { SITE_ORIGIN } from './siteOrigin'

const OPEN_GRAPH_LOCALE = {
  de: 'de_DE',
  'en-GB': 'en_GB',
  ru: 'ru_RU',
  fr: 'fr_FR',
}

export function openGraphLocale(locale) {
  return OPEN_GRAPH_LOCALE[locale] || OPEN_GRAPH_LOCALE[DEFAULT_LOCALE]
}

export function absoluteSiteUrl(asPath, locale, defaultLocale = DEFAULT_LOCALE) {
  return `${SITE_ORIGIN}${localizedPath(asPath, locale, defaultLocale)}`
}

export function socialImageUrl(imageUrl) {
  const url = imageUrl || HERO_PHOTO_URL
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  if (url.startsWith('/')) return `${SITE_ORIGIN}${url}`
  return url
}