import { formatLocaleDate } from './locale'

export function pressKindLabel(t, kind) {
  if (!kind) return ''
  return t(`press.kinds.${kind}`, { defaultValue: kind })
}

export function formatPressDate(value, locale) {
  return formatLocaleDate(value, locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}
