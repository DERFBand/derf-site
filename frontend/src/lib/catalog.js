export const SONGS = [
  { title: 'Вампир', language: 'ru' },
  { title: 'Das Licht', language: 'de' },
  { title: 'Hideout', language: 'en' },
  { title: 'Vollständig', language: 'de' },
  { title: 'Schmerz', language: 'mixed' },
]

export function categoryLabel(t, code) {
  if (!code) return ''
  const key = `categories.${code}`
  const label = t(key)
  return label === key ? code : label
}

/** Format a song's language code or comma-separated codes for the active site locale. */
export function formatSongLanguages(language, t, locale) {
  if (!language) return ''
  const codes = language.split(',').filter(Boolean)
  const names = codes.map((code) => t(`music.languages.${code}`))
  if (!names.length) return ''
  if (names.length === 1) return names[0]
  return t('music.languageSections', {
    primary: names[0],
    rest: new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names.slice(1)),
  })
}
