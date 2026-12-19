import { formatLocaleDate } from './locale'

export function formatReleaseDate(value, locale) {
  return formatLocaleDate(value, locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}
