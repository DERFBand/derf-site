export function pressKindLabel(t, kind) {
  if (!kind) return ''
  return t(`press.kinds.${kind}`, { defaultValue: kind })
}

export function formatPressDate(value, locale) {
  if (!value) return ''
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(value))
}
