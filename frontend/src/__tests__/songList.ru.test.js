import fs from 'fs'
import path from 'path'

import { render, screen, waitFor } from '@testing-library/react'

import SongList from '../components/SongList'
import { formatSongLanguages } from '../lib/catalog'
import { fetchSongs } from '../lib/contentApi'

jest.mock('../lib/contentApi', () => ({
  fetchSongs: jest.fn(),
}))

function russianT(key, options) {
  const dictionary = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../../public/locales/ru/common.json'), 'utf8'),
  )
  const value = key.split('.').reduce((node, part) => node?.[part], dictionary)
  if (key === 'music.languageSections' && options) {
    return value
      .replace('{{primary}}', options.primary)
      .replace('{{rest}}', options.rest)
  }
  return value || key
}

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: russianT, i18n: { language: 'ru' } }),
}))

describe('SongList language labels on /ru', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('uses the Russian music dictionary instead of English endonyms', async () => {
    fetchSongs.mockResolvedValueOnce([
      { id: 1, title: 'Вампир', language: 'ru' },
      { id: 2, title: 'Das Licht', language: 'de' },
      { id: 3, title: 'Hideout', language: 'en' },
      { id: 4, title: 'Schmerz', language: 'de,fr,en,ru' },
      { id: 5, title: 'Ловец', language: 'ru' },
      { id: 6, title: 'The Flood', language: 'en' },
    ])

    render(<SongList />)

    await waitFor(() => expect(screen.getByText('Вампир')).toBeInTheDocument())
    expect(screen.getAllByText('Русский').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('Немецкий').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Английский').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText(/Французский/)).toBeInTheDocument()
    expect(screen.queryByText(/^English$/)).not.toBeInTheDocument()
    expect(screen.queryByText(/^Deutsch$/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Deutsch, English/)).not.toBeInTheDocument()
  })

  it('formats comma-separated language codes with Russian conjunction copy', () => {
    const formatted = formatSongLanguages('de,fr,en,ru', russianT, 'ru')
    expect(formatted).toContain('Немецкий')
    expect(formatted).toContain('Русский')
    expect(formatted).not.toMatch(/\bEnglish\b/)
    expect(formatted).not.toMatch(/\bDeutsch\b/)
  })
})