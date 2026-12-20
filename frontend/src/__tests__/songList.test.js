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

  it('plays the published Hideout clip from the song list', async () => {
    fetchSongs.mockResolvedValueOnce([
      {
        id: 1,
        title: 'Hideout',
        language: 'en',
        playback_url: 'https://vkvideo.ru/video-211531138_456239189',
      },
    ])

    render(<SongList />)

    await waitFor(() => expect(screen.getByRole('button', { name: 'Abspielen' })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Abspielen' }))
    expect(screen.getByTitle('Hideout')).toHaveAttribute(
      'src',
      'https://vk.com/video_ext.php?oid=-211531138&id=456239189&hd=2',
    )
    expect(screen.queryByLabelText('Hideout')).not.toBeInTheDocument()
    expect(document.querySelector('iframe[src*="spotify"]')).toBeNull()
  })

  it('plays a site-hosted recording from the song list', async () => {
    fetchSongs.mockResolvedValueOnce([
      { id: 1, title: 'Hideout', language: 'en', playback_url: '/assets/audio/hideout.mp3' },
    ])

    render(<SongList />)

    await waitFor(() => expect(screen.getByRole('button', { name: 'Abspielen' })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Abspielen' }))
    expect(screen.getByLabelText('Hideout')).toHaveAttribute('src', '/assets/audio/hideout.mp3')
    expect(document.querySelector('iframe[src*="spotify"]')).toBeNull()
  })

  it('links a song title to its song page and keeps Listen on the list', async () => {
    fetchSongs.mockResolvedValueOnce([
      {
        id: 1,
        slug: 'hideout',
        title: 'Hideout',
        language: 'en',
        playback_url: 'https://vkvideo.ru/video-211531138_456239189',
      },
    ])

    render(<SongList />)

    await waitFor(() => expect(screen.getByRole('link', { name: 'Hideout' })).toHaveAttribute('href', '/music/hideout'))
    fireEvent.click(screen.getByRole('button', { name: 'Abspielen' }))
    expect(screen.getByTitle('Hideout')).toHaveAttribute(
      'src',
      'https://vk.com/video_ext.php?oid=-211531138&id=456239189&hd=2',
    )
  })

  it('does not invent a song-page link when the catalogue row has no slug', async () => {
    fetchSongs.mockResolvedValueOnce([
      { id: 1, title: 'Hideout', language: 'en' },
    ])

    render(<SongList />)

    await waitFor(() => expect(screen.getByText('Hideout')).toBeInTheDocument())
    expect(screen.queryByRole('link', { name: 'Hideout' })).not.toBeInTheDocument()
  })
})
