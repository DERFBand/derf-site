import { buildShowMetaDescription } from '../lib/pageMeta'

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