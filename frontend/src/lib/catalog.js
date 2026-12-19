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

export function songLanguageLabel(t, language) {
  if (language === 'mixed') return t('songs.mixed')
  return t(`songs.language.${language}`)
}
