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

  it('names catalogue language codes with the Russian music dictionary', () => {
    const dictionary = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales/ru/common.json'), 'utf8'),
    )
    const ruT = (key, options) => {
      const value = key.split('.').reduce((node, part) => node?.[part], dictionary)
      if (key === 'music.languageSections' && options) {
        return value
          .replace('{{primary}}', options.primary)
          .replace('{{rest}}', options.rest)
      }
      return value || key
    }
    expect(formatSongLanguages('de', ruT, 'ru')).toBe('Немецкий')
    expect(formatSongLanguages('en', ruT, 'ru')).toBe('Английский')
    expect(formatSongLanguages('ru', ruT, 'ru')).toBe('Русский')
  })
})

describe('locale dictionaries', () => {
  const locales = ['de', 'en-GB', 'ru', 'fr']
  const loginSubtitles = {
    de: 'Melden Sie sich mit Ihrem Konto an.',
    'en-GB': 'Sign in with your account.',
    ru: 'Войдите в свою учётную запись.',
    fr: 'Connectez-vous avec votre compte.',
  }
  const visitSummary = {
    de: /Besuch/i,
    'en-GB': /visit summary/i,
    ru: /сводк/i,
    fr: /visite/i,
  }
  const heroPhotoAlts = {
    de: 'D.E.R.F. mit Bass, Gitarre und Schlagzeugstöcken vor einem Steinbogen',
    'en-GB': 'D.E.R.F. with bass, guitar and drumsticks in front of a stone arch',
    ru: 'D.E.R.F. с бас-гитарой, гитарой и барабанными палочками у каменной арки',
    fr: 'D.E.R.F. avec basse, guitare et baguettes devant une arche en pierre',
  }
  const read = (locale) => JSON.parse(
    fs.readFileSync(path.join(__dirname, '../../public/locales', locale, 'common.json'), 'utf8'),
  )

  it.each(locales)('ships a written %s description for the forum and the chat', (locale) => {
    const dictionary = read(locale)
    expect(dictionary.meta.pages.forum).toBeTruthy()
    expect(dictionary.meta.pages.chat).toBeTruthy()
    expect(dictionary.meta.pages.forum).not.toBe(dictionary.meta.description)
    expect(dictionary.meta.pages.chat).not.toBe(dictionary.meta.pages.forum)
  })

  it.each(locales)('ships a %s dictionary with loading and failure copy', (locale) => {
    const dictionary = read(locale)
    expect(dictionary.status.loading).toBeTruthy()
    expect(dictionary.status.failed).toBeTruthy()
    expect(dictionary.hero.body).toMatch(/Deutsch/)
    expect(dictionary.hero.body).toMatch(/Français/)
    expect(dictionary.hero.body).not.toMatch(/heavy rock band|groupe de hard rock|Hard-Rock-Band/i)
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
    expect(dictionary.empty.noNewStudioRelease).toBeTruthy()
  })

  it('names heavy metal before hard rock in every homepage pitch', () => {
    expect(read('ru').hero.body).toMatch(/Хэви-метал/i)
    expect(read('ru').hero.body).toMatch(/хард-рока/i)
    expect(read('en-GB').hero.body).toMatch(/Heavy metal with hard rock/i)
    expect(read('de').hero.body).toMatch(/Heavy Metal mit Hard Rock/i)
    expect(read('fr').hero.body).toMatch(/Heavy metal avec hard rock/i)
  })

  it.each(locales)('ships a %s about section with the lineup and Maria Nazarova', (locale) => {
    const dictionary = read(locale)
    expect(dictionary.about.body).not.toMatch(/D\.E\.R\.F\./)
    expect(dictionary.home.musicLead).toBeTruthy()
    expect(dictionary.about.alexey).toBeTruthy()
    expect(dictionary.about.stanislav).toBeTruthy()
    expect(dictionary.about.andrey).toBeTruthy()
    expect(dictionary.about.contactPerson).toBeTruthy()
    expect(dictionary.about.contactRole).toBeTruthy()
    expect(dictionary.about.email).toBeUndefined()
  })

  it.each(locales)('ships a %s heading for the song catalogue', (locale) => {
    expect(read(locale).sections.songs).toBeTruthy()
    expect(read(locale).sections.songs).not.toBe('sections.songs')
  })

  it.each(locales)('ships a %s name for each published streaming service', (locale) => {
    const dictionary = read(locale)
    expect(dictionary.music.services.spotify).toBe('Spotify')
    expect(dictionary.music.services.apple).toBe('Apple Music')
    expect(dictionary.music.services.deezer).toBe('Deezer')
    expect(dictionary.music.services.yandex).toBeTruthy()
    expect(dictionary.music.services.vk).toBeTruthy()
    expect(dictionary.music.services.kion).toBeTruthy()
    expect(dictionary.music.services.zvuk).toBeTruthy()
    expect(dictionary.music.services['youtube-music']).toBe('YouTube Music')
    expect(dictionary.music.youtubeMusicTopic).toContain('D.E.R.F. - Topic')
    expect(dictionary.music.youtubeMusicTopic).toContain('YouTube Music')
    expect(dictionary.music.notOnService).toContain('{{service}}')
  })

  it('names Yandex Music, VK Music, KION, Zvuk, and YouTube Music in British English', () => {
    const services = read('en-GB').music.services
    expect(services.yandex).toBe('Yandex Music')
    expect(services.vk).toBe('VK Music')
    expect(services.kion).toBe('KION')
    expect(services.zvuk).toBe('Zvuk')
    expect(services['youtube-music']).toBe('YouTube Music')
    expect(read('en-GB').music.youtubeMusicTopic).toBe(
      'YouTube Music studio recording on D.E.R.F. - Topic',
    )
    expect(read('en-GB').music.notOnService).toBe('Not on {{service}}')
    expect(read('ru').music.notOnService).toBe('Нет на сервисе {{service}}')
  })

  it.each(locales)('ships a %s translated press kind for articles and interviews', (locale) => {
    const dictionary = read(locale)
    expect(dictionary.press.kinds.article).toBeTruthy()
    expect(dictionary.press.kinds.interview).toBeTruthy()
    expect(dictionary.press.kinds.article).not.toBe('article')
    expect(dictionary.press.kinds.interview).not.toBe('interview')
  })

  it('names Maria Nazarova in English and Мария Назарова in Russian', () => {
    expect(read('en-GB').about.contactPerson).toBe('Maria Nazarova')
    expect(read('ru').about.contactPerson).toBe('Мария Назарова')
  })

  it('ships the approved contact role line in every locale', () => {
    expect(read('ru').about.contactRole).toBe('Концерты, бронь и деловые вопросы')
    expect(read('en-GB').about.contactRole).toBe('Gigs, bookings and enquiries')
    expect(read('de').about.contactRole).toBe('Konzerte, Buchungen und Anfragen')
    expect(read('fr').about.contactRole).toBe('Concerts, réservations et demandes')
  })

  it('keeps the corrected Russian copy from the language issues', () => {
    const dictionary = read('ru')
    expect(dictionary.hero.body).toContain('об отчаянии')
    expect(dictionary.hero.body).toMatch(/Хэви-метал/i)
    expect(dictionary.hero.secondaryCta).not.toMatch(/Смотреть/)
    expect(dictionary.auth.subtitle).not.toMatch(/JWT/)
    expect(dictionary.sections.latestRelease).toBe('Последний студийный сингл')
    expect(dictionary.empty.events).toContain('Концерт')
    expect(dictionary.pages.login).toBe(dictionary.nav.login)
    expect(dictionary.actions.signUp).toBe('Зарегистрироваться')
    expect(dictionary.empty.releases).toBe('Релизов пока нет.')
    expect(dictionary.actions.openLink).toBe('Читать')
  })

  it('keeps the English empty states and press action off database words', () => {
    const dictionary = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales/en-GB/common.json'), 'utf8'),
    )
    expect(dictionary.empty.events).toMatch(/show/i)
    expect(dictionary.empty.events).not.toMatch(/found/i)
    expect(dictionary.empty.media).not.toMatch(/items/i)
    expect(dictionary.empty.press).not.toMatch(/items/i)
    expect(dictionary.actions.openLink).toBe('Read')
  })

  it('puts a French space before double punctuation and keeps English free of that space', () => {
    const read = (locale) => JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales', locale, 'common.json'), 'utf8'),
    )
    const values = (node) => {
      if (typeof node === 'string') return [node]
      if (node && typeof node === 'object') return Object.values(node).flatMap(values)
      return []
    }
    for (const text of values(read('fr'))) {
      expect(text).not.toMatch(/[^ \u00a0\u202f][:;!?]/)
    }
    expect(values(read('en-GB')).some((text) => / [:;!?]/.test(text))).toBe(false)
  })

  it('keeps Russian and English interface copy aligned', () => {
    const russian = read('ru')
    const english = read('en-GB')

    expect(russian.sections.featuredMedia).toBe('Избранные материалы')
    expect(russian.hero.body).toContain('хард-рока, дума, готики и индастриала')
    expect(russian.hero.body).not.toMatch(/классический хеви|тяжёлый рок/i)
    expect(russian.empty.events).toBe('Концерты пока не запланированы.')
    expect(english.empty.events).toBe('No shows are scheduled.')
    expect(russian.sections.pressHighlights).toBe('Главное из прессы')
    expect(russian.sections.pressHighlights).not.toBe(russian.sections.press)
    expect(english.sections.pressHighlights).toBe('Press highlights')
    expect(russian.nav.chat).toBe('Живой чат')
    expect(russian.sections.chat).toBe('Живой чат')
    expect(english.nav.chat).toBe('Live chat')
    expect(english.hero.body.toLowerCase().indexOf('heavy metal')).toBeLessThan(
      english.hero.body.toLowerCase().indexOf('hard rock'),
    )
    expect(russian.fallback.media).toBe('Медиа')
    expect(english.fallback.media).toBe('Media')
    expect(russian.meta.suffix).toBe('Официальный сайт')
    expect(english.meta.suffix).toBe('Official')
    expect(russian.meta.description).toBe(
      'D.E.R.F. — хэви-метал с элементами хард-рока, дума, готики и индастриала. Официальный сайт группы.',
    )
    expect(english.meta.description).toBe(
      'D.E.R.F. — heavy metal with hard rock, doom, gothic and industrial colours. Official band website.',
    )
    expect(english.meta.pages.home).toContain('DERF')
    expect(english.meta.pages.home).toContain('Saint Petersburg')
    expect(russian.meta.pages.home).toContain('DERF')
    expect(russian.meta.pages.home).toContain('Санкт-Петербург')
    expect(english.meta.pages.music).not.toBe(english.meta.pages.home)
    expect(english.meta.pages.shows).not.toBe(english.meta.pages.media)
    expect(russian.meta.pages.press).not.toBe(russian.meta.description)
    expect(russian.footer.copyright).toBe('© {{year}} {{brand}} Все права защищены.')
    expect(english.footer.copyright).toBe('© {{year}} {{brand}} All rights reserved.')
  })

  it.each(locales)('prints one copyright line with the year and band name in %s', (locale) => {
    const dictionary = read(locale)
    const line = dictionary.footer.copyright
      .replace('{{year}}', '2026')
      .replace('{{brand}}', dictionary.brand)
    expect(dictionary.brand).toBe('D.E.R.F.')
    expect(line).toMatch(/^© 2026 D\.E\.R\.F\./)
    expect(line).toContain(dictionary.footer.rights)
  })

  it.each(locales)('keeps the %s login subtitle about the account, not the visit summary', (locale) => {
    const dictionary = read(locale)
    expect(dictionary.auth.subtitle).toBe(loginSubtitles[locale])
    expect(dictionary.stats.loginRequired).toMatch(visitSummary[locale])
    expect(dictionary.chat.signInToPost).toBeTruthy()
    expect(dictionary.chat.signInToPost).not.toMatch(visitSummary[locale])
  })

  it.each(locales)('names the band and the hero photograph in the %s alt', (locale) => {
    const alt = read(locale).hero.photoAlt
    expect(alt).toBe(heroPhotoAlts[locale])
    expect(alt).not.toBe('D.E.R.F.')
  })
})