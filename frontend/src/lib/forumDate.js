import { dateLocale } from './locale'
import { formatShowDate } from './showTime'

export function formatForumDate(value, locale) {
  if (!value) return ''
  return formatShowDate(value, dateLocale(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}