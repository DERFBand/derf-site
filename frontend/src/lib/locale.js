export const DEFAULT_LOCALE = 'en-GB'
const DEFAULT_LOCALE_PREFIX = new RegExp(`^/${DEFAULT_LOCALE}(?=/|$)`, 'i')

export const SITE_ORIGIN = 'https://derfband.com'

export const SITE_LOCALES = ['de', 'en-GB', 'ru', 'fr']

export const LOCALE_ENDONYMS = {
  de: 'Deutsch',
  'en-GB': 'English',
  ru: 'Русский',
  fr: 'Français',
}

const CATALOG_LANG = {
  de: 'de',
  en: 'en',
  'en-GB': 'en',
  ru: 'ru',
  fr: 'fr',
}

const DATE_LOCALE = {
  de: 'de',
  en: 'en-GB',
  'en-GB': 'en-GB',
  ru: 'ru',
  fr: 'fr',
}

export function catalogLang(locale) {
  return CATALOG_LANG[locale] || CATALOG_LANG[DEFAULT_LOCALE]
}

export function dateLocale(locale) {
  return DATE_LOCALE[locale] || DATE_LOCALE[DEFAULT_LOCALE]
}

export function formatLocaleDate(value, locale, options) {
  if (!value) return ''
  return new Intl.DateTimeFormat(dateLocale(locale), options).format(new Date(value))
}

export function stripLocalePrefix(pathname) {
  const path = pathname || '/'
  const stripped = path.replace(/^\/(de|en-GB|en|ru|fr)(?=\/|$)/, '')
  return stripped || '/'
}

// Next.js treats /en-GB and mixed-case /en-gb as the same English pages as the bare URLs.
export function unprefixedDefaultLocalePath(pathname) {
  const path = pathname || '/'
  if (!DEFAULT_LOCALE_PREFIX.test(path)) return null
  const rest = path.replace(DEFAULT_LOCALE_PREFIX, '')
  if (!rest || rest === '/') return '/'
  return rest
}

// Canonical and hreflang URLs name the page itself, not a query-string or hash variant.
export function localizedPath(asPath, locale, defaultLocale = DEFAULT_LOCALE) {
  const rawPath = String(asPath || '/').split('?')[0].split('#')[0]
  const pathname = stripLocalePrefix(rawPath || '/')
  const prefix = locale === defaultLocale ? '' : `/${locale}`
  return pathname === '/' ? prefix || '/' : `${prefix}${pathname}`
}

export function absoluteLocalizedUrl(asPath, locale, defaultLocale = DEFAULT_LOCALE) {
  return `${SITE_ORIGIN}${localizedPath(asPath, locale, defaultLocale)}`
}
