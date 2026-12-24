jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => children,
}))

jest.mock('next/router', () => ({
  useRouter: () => ({ locale: 'en', isReady: true }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({ siteName: 'D.E.R.F.' }),
}))

jest.mock('../lib/contentApi', () => ({
  fetchHomeContent: jest.fn(),
  fetchMediaList: jest.fn(),
  fetchSongs: jest.fn(),
}))

import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import Home from '../pages/index'
import { fetchHomeContent, fetchMediaList, fetchSongs } from '../lib/contentApi'

describe('homepage layout', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('states the latest release and the next show once, and links the hero card to media', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: 'Hideout' },
      next_event: {
        id: 2,
        title: 'Jamfest',
        venue: 'Club',
        city: 'Town',
        start_at: '2026-12-19T19:00:00',
        ticket_url: 'https://vk.cc/d0pF1t',
      },
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Hideout' })).toBeInTheDocument())
    expect(screen.getAllByRole('heading', { name: 'Hideout' })).toHaveLength(1)
    expect(screen.getAllByText('Jamfest')).toHaveLength(1)
    expect(screen.getAllByText('sections.latestRelease')).toHaveLength(1)
    expect(screen.getAllByText('sections.nextShow')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'actions.allMedia' })).toHaveAttribute('href', '/media')
  })

  it('shows the next-show image when next_event.image_url is present', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: 'Hideout' },
      next_event: {
        id: 2,
        title: 'Jamfest',
        venue: 'Club',
        city: 'Town',
        start_at: '2026-12-19T19:00:00',
        ticket_url: 'https://vk.cc/d0pF1t',
        source_url: 'https://vk.com/wall-211531138_1',
        image_url: '/assets/gallery/videos/vk-456239191.jpg',
        description: 'Doors open at 19:00.',
      },
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Jamfest' })).toBeInTheDocument())
    const image = screen.getByRole('img', { name: 'Jamfest' })
    expect(image).toHaveAttribute('src', '/assets/gallery/videos/vk-456239191.jpg')
    expect(image.closest('a')).toBeNull()
    expect(image).toHaveClass('object-contain')
    expect(image).not.toHaveClass('object-cover')
    expect(image).not.toHaveClass('max-h-[80vh]')
    expect(image.parentElement).toHaveClass('aspect-square')
    expect(image.parentElement).not.toHaveClass('aspect-[16/10]')
    const heading = screen.getByRole('heading', { name: 'Jamfest' })
    expect(image.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('link', { name: 'actions.tickets' })).toHaveAttribute('href', 'https://vk.cc/d0pF1t')
    expect(screen.getByRole('link', { name: 'actions.source' })).toHaveAttribute('href', 'https://vk.com/wall-211531138_1')
    expect(screen.getByText('Doors open at 19:00.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Jamfest/ })).toHaveAttribute('href', '/shows/2')
  })

  it('prints the latest release as a calendar date and keeps the next-show clock time', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: {
        id: 1,
        title: 'Vollständig',
        release_date: '2025-08-15T00:00:00',
      },
      next_event: {
        id: 2,
        title: 'Jamfest',
        venue: 'Club',
        city: 'Town',
        start_at: '2026-12-19T19:00:00',
      },
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Vollständig' })).toBeInTheDocument())
    expect(screen.getByText('15 August 2025')).toBeInTheDocument()
    expect(screen.queryByText(/00:00/)).not.toBeInTheDocument()
    expect(screen.getByText('19 December 2026 at 19:00')).toBeInTheDocument()
  })

  it('embeds the latest release Spotify player in the release card', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: {
        id: 1,
        title: 'Vollständig',
        playback_url: 'https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl',
      },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    const frame = await screen.findByTitle('Vollständig')
    expect(frame.tagName).toBe('IFRAME')
    expect(frame).toHaveAttribute(
      'src',
      'https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl',
    )
    expect(frame).toHaveClass('w-full')
    expect(frame.closest('article')).not.toBeNull()
  })

  it('does not embed a player when the latest release has no playback URL', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: 'Hideout' },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Hideout' })).toBeInTheDocument())
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('does not repeat the release cover on the homepage when only the hero names the release', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: {
        id: 1,
        title: 'Hideout',
        cover_url: 'https://example.com/hideout-cover.jpg',
      },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Hideout' })).toBeInTheDocument())
    expect(screen.queryByRole('img', { name: 'Hideout' })).not.toBeInTheDocument()
  })

  it('shows a song image in the homepage song list when image_url is present', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: 'Hideout' },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([{
      id: 3,
      slug: 'schmerz',
      title: 'Schmerz',
      language: 'de',
      image_url: 'https://example.com/song-schmerz.jpg',
    }])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('img', { name: 'Schmerz' })).toHaveAttribute('src', 'https://example.com/song-schmerz.jpg'))
    const still = screen.getByRole('img', { name: 'Schmerz' })
    expect(still).toHaveClass('object-contain')
    expect(still).not.toHaveClass('object-cover')
    expect(still).toHaveClass('h-12')
    expect(still).toHaveClass('w-auto')
    expect(still).not.toHaveClass('w-12')
    expect(screen.getByText('Schmerz')).toBeInTheDocument()
  })

  it('keeps a featured portrait photograph readable instead of cropping it into a square', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: 'Hideout' },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([{
      id: 9,
      media_type: 'photo',
      url: '/assets/gallery/photos/457239447.jpg',
      title: 'JamFest',
    }])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('img', { name: 'JamFest' })).toBeInTheDocument())
    const photo = screen.getByRole('img', { name: 'JamFest' })
    expect(photo).toHaveAttribute('src', '/assets/gallery/photos/457239447.jpg')
    expect(photo).toHaveClass('object-contain')
    expect(photo).not.toHaveClass('object-cover')
    expect(photo).toHaveClass('h-20')
    expect(photo).toHaveClass('w-auto')
    expect(photo).not.toHaveClass('w-20')
  })

  it('keeps a featured video still readable instead of cropping it into a square', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: 'Hideout' },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([{
      id: 4,
      media_type: 'video',
      url: 'https://vkvideo.ru/video-211531138_456239191',
      thumbnail_url: '/assets/gallery/videos/vk-456239191.jpg',
      title: 'Time of Requital',
    }])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('img', { name: 'Time of Requital' })).toBeInTheDocument())
    const still = screen.getByRole('img', { name: 'Time of Requital' })
    expect(still).toHaveAttribute('src', '/assets/gallery/videos/vk-456239191.jpg')
    expect(still).toHaveClass('object-contain')
    expect(still).not.toHaveClass('object-cover')
    expect(still).toHaveClass('h-20')
    expect(still).toHaveClass('w-auto')
    expect(still).not.toHaveClass('w-20')
  })

  it('links a homepage song title to its song page', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: 'Hideout' },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([{
      id: 3,
      slug: 'schmerz',
      title: 'Schmerz',
      language: 'de',
    }])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('link', { name: 'Schmerz' })).toHaveAttribute('href', '/music/schmerz'))
  })

  it('links the community shortcuts to the forum and live chat pages', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: null,
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('link', { name: 'sections.forum' })).toHaveAttribute('href', '/forum'))
    expect(screen.getByRole('link', { name: 'sections.chat' })).toHaveAttribute('href', '/chat')
  })

  it('shows the no-new-release notice and a link to the music page', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: null,
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByText('empty.noNewStudioRelease')).toBeInTheDocument())
    expect(screen.getByRole('link', { name: 'nav.music' })).toHaveAttribute('href', '/music')
  })

  it('falls back to the translated media label when a featured item has no title', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: 'Hideout' },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([{
      id: 9,
      media_type: 'photo',
      url: '/assets/gallery/photos/untitled.jpg',
    }])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByText('fallback.media')).toBeInTheDocument())
    expect(screen.queryByText('Media')).not.toBeInTheDocument()
  })

  it('embeds MusicGroup JSON-LD with DERF and official profile links', async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: null,
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])
    const siteLinks = [
      { id: 1, url: 'https://vk.com/derfmusic' },
      { id: 2, url: 'https://band.link/UXd3W' },
    ]

    const { container } = render(<Home siteLinks={siteLinks} />)

    await waitFor(() => expect(fetchHomeContent).toHaveBeenCalled())
    const jsonLd = container.querySelector('script[type="application/ld+json"]')
    expect(jsonLd).toBeTruthy()
    const payload = JSON.parse(jsonLd.textContent)
    expect(payload['@type']).toBe('MusicGroup')
    expect(payload.name).toBe('D.E.R.F.')
    expect(payload.alternateName).toBe('DERF')
    expect(payload.sameAs).toEqual(['https://vk.com/derfmusic', 'https://band.link/UXd3W'])
  })

  it('plays the latest release on the site from the hero Listen button', async () => {
    const play = jest.fn().mockResolvedValue(undefined)
    window.HTMLMediaElement.prototype.play = play
    window.HTMLElement.prototype.scrollIntoView = jest.fn()
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: {
        id: 1,
        title: 'Hideout',
        playback_url: '/assets/audio/hideout.mp3',
        external_url: 'https://band.link/SJMpv',
      },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByLabelText('Hideout')).toHaveAttribute('src', '/assets/audio/hideout.mp3'))
    expect(screen.queryByRole('link', { name: 'hero.primaryCta' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'hero.primaryCta' }))
    expect(play).toHaveBeenCalled()
    expect(screen.queryByTitle('Hideout')).not.toBeInTheDocument()
  })

  it('starts the latest YouTube release from the hero Listen button', async () => {
    window.HTMLElement.prototype.scrollIntoView = jest.fn()
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: {
        id: 1,
        title: 'Vollständig',
        playback_url: 'https://www.youtube.com/watch?v=TTzgTo5lWBg',
        external_url: 'https://band.link/UXd3W',
      },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByTitle('Vollständig')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/TTzgTo5lWBg',
    ))
    fireEvent.click(screen.getByRole('button', { name: 'hero.primaryCta' }))
    expect(screen.getByTitle('Vollständig')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/TTzgTo5lWBg?autoplay=1',
    )
  })

  it('scrolls to the home music block when the latest release cannot play on the site', async () => {
    window.HTMLElement.prototype.scrollIntoView = jest.fn()
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: {
        id: 1,
        title: 'Vollständig',
        playback_url: 'https://band.link/UXd3W',
        external_url: 'https://band.link/UXd3W',
      },
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValueOnce([])
    fetchSongs.mockResolvedValueOnce([])

    render(<Home />)

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Vollständig' })).toBeInTheDocument())
    expect(screen.queryByRole('link', { name: 'hero.primaryCta' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'hero.primaryCta' }))
    expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenCalled()
  })
})
