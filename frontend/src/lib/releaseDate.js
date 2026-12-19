import { dateLocale } from './locale'

export function formatReleaseDate(value, locale) {
  if (!value) return ''
  return new Intl.DateTimeFormat(dateLocale(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(value))
}
