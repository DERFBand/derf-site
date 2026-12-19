jest.mock('next/router', () => ({
  useRouter: () => ({ locale: 'en-GB', isReady: true }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({ siteName: 'D.E.R.F.' }),
}))

jest.mock('../components/Hero', () => () => <div>Hero</div>)
jest.mock('../components/EventCard', () => ({ event }) => <div>{event.title}</div>)
jest.mock('../components/MediaGrid', () => ({ items }) => <div>media:{items.length}</div>)

jest.mock('../lib/contentApi', () => ({
  fetchHomeContent: jest.fn(),
  fetchMediaList: jest.fn(),
  fetchReleases: jest.fn(),
  fetchSongs: jest.fn(),
  fetchPressItems: jest.fn(),
  fetchEvents: jest.fn(),
}))

import { render, screen, waitFor } from '@testing-library/react'

import Home from '../pages/index'
import Media from '../pages/media'
import Music from '../pages/music'
import Press from '../pages/press'
import Shows from '../pages/shows'
import {
  fetchEvents,
  fetchHomeContent,
  fetchMediaList,
  fetchPressItems,
  fetchReleases,
  fetchSongs,
} from '../lib/contentApi'

describe('pages data loading', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    fetchSongs.mockResolvedValue([])
  })

  it('loads and renders home', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: 'Rel' },
      next_event: {
        id: 2,
        title: 'Show',
        venue: 'A',
        city: 'B',
        start_at: '2026-01-01T10:00:00',
        ticket_url: 'https://vk.cc/d0pF1t',
      },
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    render(<Home />)
    await waitFor(() => expect(screen.getByRole('link', { name: 'actions.tickets' })).toBeInTheDocument())
    expect(fetchHomeContent).toHaveBeenCalled()
    expect(screen.getByText('Hero')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'actions.tickets' })).toHaveAttribute('href', 'https://vk.cc/d0pF1t')
    expect(screen.getByText('about.body')).toBeInTheDocument()
    expect(screen.getByText('about.alexey')).toBeInTheDocument()
    expect(screen.getByText('about.stanislav')).toBeInTheDocument()
    expect(screen.getByText('about.andrey')).toBeInTheDocument()
    expect(screen.getByText('about.contactPerson')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'about.email' })).toHaveAttribute('href', 'mailto:about.email')
  })

  it('loads and renders music', async () => {
    fetchReleases.mockResolvedValueOnce([{
      id: 1,
      slug: 'UXd3W',
      title: 'Vollständig',
      cover_url: 'https://example.com/cover.jpg',
      release_date: '2025-08-15T00:00:00',
      external_url: 'https://band.link/UXd3W',
    }])
    fetchSongs.mockResolvedValueOnce([
      {
        id: 1,
        slug: 'vollstandig',
        title: 'Vollständig',
        language: 'de',
        author: 'Alexey Dobrov',
        year_label: '2014',
        duration: '3:50',
        recording_credit: 'studio',
        source_url: 'https://vk.com/@derfmusic-teksty-pesen-derf',
      },
      {
        id: 2,
        slug: 'schmerz',
        title: 'Schmerz',
        language: 'de,fr,en,ru',
        author: 'Alexey Dobrov',
        source_url: 'https://vk.com/@derfmusic-teksty-pesen-derf',
      },
    ])
    render(<Music />)
    await waitFor(() => expect(screen.getAllByText('Vollständig').length).toBeGreaterThan(0))
    expect(screen.queryByText('UXd3W')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Vollständig' })).toHaveAttribute('src', 'https://example.com/cover.jpg')
    expect(screen.getByText(/music\.languages\.de/)).toBeInTheDocument()
    expect(screen.getByText(/music\.languageSections/)).toBeInTheDocument()
    expect(screen.getAllByText(/music\.authors\.alexeyDobrov/).length).toBeGreaterThan(0)
    expect(screen.getByText(/2014/)).toBeInTheDocument()
    expect(screen.getByText(/3:50/)).toBeInTheDocument()
    const lyricLinks = screen.getAllByRole('link', { name: 'music.lyrics' })
    expect(lyricLinks).toHaveLength(2)
    lyricLinks.forEach((link) => {
      expect(link).toHaveAttribute('href', 'https://vk.com/@derfmusic-teksty-pesen-derf')
    })
  })

  it('lists a live song that has no lyric article', async () => {
    fetchReleases.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([{
      id: 2,
      slug: 'lovets',
      title: 'Ловец',
      is_live: true,
      source_url: 'https://vkvideo.ru/@derfmusic/all',
    }])
    render(<Music />)
    await waitFor(() => expect(screen.getByText('Ловец')).toBeInTheDocument())
    expect(screen.getByText('music.playedLive')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'music.liveVideo' })).toHaveAttribute(
      'href',
      'https://vkvideo.ru/@derfmusic/all',
    )
  })

  it('loads and renders press', async () => {
    fetchPressItems.mockResolvedValueOnce([{ id: 1, title: 'Press', url: 'https://example.com', kind: 'article' }])
    render(<Press />)
    await waitFor(() => expect(fetchPressItems).toHaveBeenCalled())
    expect(screen.getByText('Press')).toBeInTheDocument()
  })

  it('loads and renders shows', async () => {
    fetchEvents.mockResolvedValueOnce([{ id: 1, title: 'Show', start_at: '2030-01-01T10:00:00' }])
    render(<Shows />)
    await waitFor(() => expect(fetchEvents).toHaveBeenCalled())
    expect(screen.getByText('Show')).toBeInTheDocument()
  })

  it('says nothing is scheduled when every show is already past', async () => {
    fetchEvents.mockResolvedValueOnce([{ id: 1, title: 'Old show', start_at: '2020-01-01T10:00:00' }])
    render(<Shows />)
    await waitFor(() => expect(screen.getByText('Old show')).toBeInTheDocument())
    expect(screen.getByText('empty.upcomingShows')).toBeInTheDocument()
    expect(screen.queryByText('empty.events')).not.toBeInTheDocument()
    expect(screen.queryByText('empty.pastShows')).not.toBeInTheDocument()
  })

  it('says there are no past shows when every concert is still upcoming', async () => {
    fetchEvents.mockResolvedValueOnce([{ id: 1, title: 'Next show', start_at: '2030-01-01T10:00:00' }])
    render(<Shows />)
    await waitFor(() => expect(screen.getByText('Next show')).toBeInTheDocument())
    expect(screen.getByText('empty.pastShows')).toBeInTheDocument()
  })

  it('loads and renders media', async () => {
    fetchMediaList.mockResolvedValueOnce([{ id: 1, media_type: 'photo' }])
    render(<Media />)
    await waitFor(() => expect(fetchMediaList).toHaveBeenCalled())
    expect(screen.getByText('media:1')).toBeInTheDocument()
  })

  it('does not call a loading catalog empty', () => {
    fetchReleases.mockReturnValueOnce(new Promise(() => {}))
    fetchSongs.mockReturnValueOnce(new Promise(() => {}))
    render(<Music />)
    expect(screen.getAllByText('status.loading').length).toBeGreaterThan(0)
    expect(screen.queryByText('empty.releases')).not.toBeInTheDocument()
  })

  it('says the catalog could not be loaded', async () => {
    fetchPressItems.mockRejectedValueOnce(new Error('offline'))
    render(<Press />)
    await waitFor(() => expect(screen.getByText('status.failed')).toBeInTheDocument())
    expect(screen.queryByText('empty.press')).not.toBeInTheDocument()
  })
})
