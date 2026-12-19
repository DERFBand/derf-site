import fs from 'fs'
import path from 'path'

import { categoryLabel, formatSongLanguages, SONGS } from '../lib/catalog'

const labels = {
  'categories.article': 'Article',
  'categories.video_archive': 'Video archive',
  'categories.photo': 'Photo',
  'music.languages.ru': 'Russisch',
  'music.languages.en': 'Englisch',
  'music.languages.de': 'Deutsch',
  'music.languages.fr': 'Französisch',
}
const t = (key, options) => {
  if (key === 'music.languageSections') {
    return `${options.primary}, mit Abschnitten auf ${options.rest} im selben Song`
  }
  return labels[key] || key
}

describe('catalog labels', () => {
  it('translates stored category codes', () => {
    expect(categoryLabel(t, 'article')).toBe('Article')
    expect(categoryLabel(t, 'video_archive')).toBe('Video archive')
    expect(categoryLabel(t, 'photo')).toBe('Photo')
    expect(categoryLabel(t, 'unknown')).toBe('unknown')
  })

  it('keeps published song titles and names their language', () => {
    expect(SONGS.map((song) => song.title)).toEqual([
      'Вампир',
      'Das Licht',
      'Hideout',
      'Vollständig',
      'Schmerz',
    ])
    expect(formatSongLanguages('ru', t, 'de')).toBe('Russisch')
    expect(formatSongLanguages('de,fr,en,ru', t, 'de')).toContain('Deutsch')
    expect(formatSongLanguages('de,fr,en,ru', t, 'de')).toContain('Russisch')
  })
})

describe('locale dictionaries', () => {
  const locales = ['de', 'en-GB', 'ru', 'fr']

  it.each(locales)('ships a %s dictionary with loading and failure copy', (locale) => {
    const file = path.join(__dirname, '../../public/locales', locale, 'common.json')
    const dictionary = JSON.parse(fs.readFileSync(file, 'utf8'))
    expect(dictionary.status.loading).toBeTruthy()
    expect(dictionary.status.failed).toBeTruthy()
    expect(dictionary.hero.body).toMatch(/Deutsch/)
    expect(dictionary.hero.body).toMatch(/Français/)
    expect(dictionary.hero.body).not.toMatch(/heavy rock|rock lourd/i)
  })

  it('names each media filter empty state without reusing the whole-catalog line', () => {
    const dictionary = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales/en-GB/common.json'), 'utf8'),
    )
    expect(dictionary.empty.media).toBeTruthy()
    expect(dictionary.empty.photos).toBeTruthy()
    expect(dictionary.empty.videos).toBeTruthy()
    expect(dictionary.empty.audio).toBeTruthy()
    expect(dictionary.empty.photos).not.toBe(dictionary.empty.media)
    expect(dictionary.empty.videos).not.toBe(dictionary.empty.media)
    expect(dictionary.empty.audio).not.toBe(dictionary.empty.media)
    expect(dictionary.empty.photos).toBe('There are no photos.')
    expect(dictionary.empty.videos).toBe('There are no videos.')
    expect(dictionary.empty.audio).toBe('There are no audio recordings.')
    expect(dictionary.empty.media).toBe('There is no media yet.')
  })

  it('calls the Russian phrase тяжёлый рок hard rock in the other languages', () => {
    const read = (locale) => JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales', locale, 'common.json'), 'utf8'),
    )
    expect(read('ru').hero.body).toContain('Тяжёлый рок')
    expect(read('en-GB').hero.body).toContain('Hard rock')
    expect(read('de').hero.body).toContain('Hard Rock')
    expect(read('fr').hero.body).toContain('Hard rock')
  })

  it.each(locales)('ships a %s about section with the lineup and Maria Nazarova', (locale) => {
    const dictionary = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales', locale, 'common.json'), 'utf8'),
    )
    expect(dictionary.about.body).toMatch(/D\.E\.R\.F\./)
    expect(dictionary.about.alexey).toBeTruthy()
    expect(dictionary.about.stanislav).toBeTruthy()
    expect(dictionary.about.andrey).toBeTruthy()
    expect(dictionary.about.contactPerson).toBeTruthy()
    expect(dictionary.about.email).toBeUndefined()
  })

  it.each(locales)('ships a %s translated press kind for articles and interviews', (locale) => {
    const dictionary = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales', locale, 'common.json'), 'utf8'),
    )
    expect(dictionary.press.kinds.article).toBeTruthy()
    expect(dictionary.press.kinds.interview).toBeTruthy()
    expect(dictionary.press.kinds.article).not.toBe('article')
    expect(dictionary.press.kinds.interview).not.toBe('interview')
  })

  it('names Maria Nazarova in English and Мария Назарова in Russian', () => {
    const read = (locale) => JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales', locale, 'common.json'), 'utf8'),
    )
    expect(read('en-GB').about.contactPerson).toBe('Maria Nazarova')
    expect(read('ru').about.contactPerson).toBe('Мария Назарова')
  })

  it('keeps the Russian copy defects named in the language issues', () => {
    const dictionary = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales/ru/common.json'), 'utf8'),
    )
    expect(dictionary.hero.body).toContain('об отчаянии')
    expect(dictionary.hero.body).toContain('хеви')
    expect(dictionary.hero.secondaryCta).not.toMatch(/Смотреть/)
    expect(dictionary.auth.subtitle).not.toMatch(/JWT/)
    expect(dictionary.sections.latestRelease).toBe('Новый релиз')
    expect(dictionary.empty.events).toContain('Концерт')
  })

  it.each(locales)('prints one period after D.E.R.F. in the %s copyright line', (locale) => {
    const dictionary = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales', locale, 'common.json'), 'utf8'),
    )
    const line = dictionary.footer.copyright
      .replace('{{year}}', '2026')
      .replace('{{brand}}', dictionary.brand)
      .replace('{{rights}}', dictionary.footer.rights)
    expect(dictionary.brand).toBe('D.E.R.F.')
    expect(line).toBe(`© 2026 ${dictionary.brand} ${dictionary.footer.rights}`)
  })
})
