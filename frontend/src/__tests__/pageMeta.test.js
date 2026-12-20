import { buildShowMetaDescription, buildSongMetaDescription } from '../lib/pageMeta'

describe('buildShowMetaDescription', () => {
  it('joins title, venue, city and the catalogue description', () => {
    const text = buildShowMetaDescription({
      title: 'Свежесть Фест',
      venue: 'Fish Fabrique Craft & Music Bar',
      city: 'Санкт-Петербург',
      description: 'Вход через арку на Лиговском проспекте, 53.',
    })

    expect(text).toBe(
      'Свежесть Фест — Fish Fabrique Craft & Music Bar · Санкт-Петербург. Вход через арку на Лиговском проспекте, 53.'
    )
  })

  it('truncates an overlong concert description', () => {
    const longBody = 'a'.repeat(400)
    const text = buildShowMetaDescription({
      title: 'Jam Fest',
      city: 'Saint Petersburg',
      description: longBody,
    })

    expect(text.length).toBeLessThanOrEqual(320)
    expect(text.endsWith('…')).toBe(true)
    expect(text.startsWith('Jam Fest — Saint Petersburg.')).toBe(true)
  })

  it('returns an empty string when the concert is missing', () => {
    expect(buildShowMetaDescription(null)).toBe('')
  })
})

describe('buildSongMetaDescription', () => {
  it('joins the song title with the localised catalogue facts', () => {
    const text = buildSongMetaDescription(
      {
        title: 'Вампир',
        year_label: '2003',
      },
      {
        language: 'Русский',
        author: 'Алексей Добров',
      },
    )

    expect(text).toBe('Вампир — Русский · Алексей Добров · 2003')
  })

  it('keeps the title when the catalogue facts are empty', () => {
    expect(buildSongMetaDescription({ title: 'Das Licht' })).toBe('Das Licht')
  })

  it('adds the live label, duration, and recording credit when the catalogue has them', () => {
    const text = buildSongMetaDescription(
      {
        title: 'Hideout',
        year_label: '2015',
        duration: '3:51',
        is_live: true,
        recording_credit: 'Recorded at Captain Drake.',
      },
      {
        language: 'English',
        author: 'Alexey Dobrov',
        liveLabel: 'Played live',
        durationLabel: 'Duration',
      },
    )

    expect(text).toBe(
      'Hideout — English · Alexey Dobrov · 2015. Played live. Duration: 3:51. Recorded at Captain Drake.',
    )
  })

  it('truncates an overlong song description', () => {
    const text = buildSongMetaDescription(
      {
        title: 'Hideout',
        recording_credit: 'a'.repeat(400),
      },
      { language: 'English' },
    )

    expect(text.length).toBeLessThanOrEqual(320)
    expect(text.endsWith('…')).toBe(true)
    expect(text.startsWith('Hideout — English.')).toBe(true)
  })

  it('returns an empty string when the song is missing', () => {
    expect(buildSongMetaDescription(null)).toBe('')
  })
})
