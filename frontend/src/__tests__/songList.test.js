import fs from 'fs'
import path from 'path'

import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import SongList from '../components/SongList'
import { formatSongLanguages } from '../lib/catalog'
import { fetchSongs } from '../lib/contentApi'

jest.mock('../lib/contentApi', () => ({
  fetchSongs: jest.fn(),
}))

function germanT(key, options) {
  const dictionary = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../../public/locales/de/common.json'), 'utf8'),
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
  useTranslation: () => ({ t: germanT, i18n: { language: 'de' } }),
}))

describe('SongList language labels', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('uses the German music dictionary for Russian and English songs', async () => {
    fetchSongs.mockResolvedValueOnce([
      { id: 1, title: 'Вампир', language: 'ru' },
      { id: 2, title: 'Hideout', language: 'en' },
      { id: 3, title: 'Schmerz', language: 'de,fr,en,ru' },
      { id: 4, title: 'Ловец', language: 'ru' },
      { id: 5, title: 'The Flood', language: 'en' },
    ])

    render(<SongList />)

    await waitFor(() => expect(screen.getByText('Вампир')).toBeInTheDocument())
    expect(screen.getAllByText('Russisch').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Englisch').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/Französisch/)).toBeInTheDocument()
    expect(screen.queryByText('Русский')).not.toBeInTheDocument()
    expect(screen.queryByText('English')).not.toBeInTheDocument()
  })

  it('formats mixed-language songs like the music page', () => {
    const formatted = formatSongLanguages('de,fr,en,ru', germanT, 'de')
    expect(formatted).toContain('Deutsch')
    expect(formatted).toContain('Russisch')
    expect(formatted).not.toMatch(/Русский|English/)
  })
})

describe('SongList playback', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it.each([
    ['Hideout', 'en', 'https://vkvideo.ru/video-211531138_456239189', '456239189'],
    ['Vollständig', 'de', 'https://vkvideo.ru/video-211531138_456239183', '456239183'],
  ])('plays the %s clip when Play is chosen', async (title, language, playback_url, videoId) => {
    fetchSongs.mockResolvedValueOnce([{
      id: 2,
      title,
      language,
      playback_url,
    }])

    render(<SongList />)

    await waitFor(() => expect(screen.getByText(title)).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Abspielen' }))
    expect(screen.getByTitle(title)).toHaveAttribute(
      'src',
      `https://vk.com/video_ext.php?oid=-211531138&id=${videoId}&hd=2`,
    )
  })
})
