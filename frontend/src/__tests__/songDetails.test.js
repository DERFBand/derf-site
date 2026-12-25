jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => children,
}))

let routeSlug = 'vampir'

jest.mock('next/router', () => ({
  useRouter: () => ({
    locale: 'ru',
    defaultLocale: 'en-GB',
    get asPath() {
      return `/music/${routeSlug}`
    },
    query: { get slug() { return routeSlug } },
    isReady: true,
  }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'ru' } }),
}))

jest.mock('next-i18next/serverSideTranslations', () => ({
  serverSideTranslations: jest.fn(async (locale) => ({ _nextI18Next: { initialLocale: locale } })),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({
    siteName: 'D.E.R.F.',
    siteDescription: 'Official band site',
  }),
}))

jest.mock('../lib/contentApi', () => ({
  fetchSong: jest.fn(),
}))

import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import SongDetails, { getStaticPaths, getStaticProps } from '../pages/music/[slug]'
import { fetchSong } from '../lib/contentApi'
import { HERO_PHOTO_URL } from '../lib/heroPhoto'
import { SITE_ORIGIN } from '../lib/siteOrigin'

const song = {
  id: 1,
  slug: 'vampir',
  title: 'Вампир',
  language: 'ru',
  author: 'Alexey Dobrov',
  year_label: '2003',
  source_url: 'https://vk.com/@derfmusic-teksty-pesen-derf',
}

async function mountSong(songData, { failed = false, missing = false } = {}) {
  if (songData?.slug) routeSlug = songData.slug
  else if (!songData) routeSlug = 'vampir'

  if (missing) {
    const error = new Error('missing')
    error.response = { status: 404 }
    fetchSong.mockRejectedValueOnce(error)
  } else if (failed) {
    fetchSong.mockRejectedValueOnce(new Error('unavailable'))
  } else if (songData) {
    fetchSong.mockResolvedValueOnce(songData)
  } else {
    fetchSong.mockReturnValue(new Promise(() => {}))
  }

  const view = render(<SongDetails />)
  if (songData && !failed && !missing) {
    await waitFor(() => expect(screen.getByRole('heading', { name: songData.title })).toBeInTheDocument())
  }
  if (missing) {
    await waitFor(() => expect(screen.getByText('music.missing')).toBeInTheDocument())
  }
  if (failed) {
    await waitFor(() => expect(screen.getByText('status.failed')).toBeInTheDocument())
  }
  return view
}

describe('song details', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    routeSlug = 'vampir'
    document.querySelectorAll('title, meta, link[rel="canonical"]').forEach((node) => node.remove())
  })

  function pageTitle() {
    return document.querySelector('title')?.textContent ?? ''
  }

  function metaContent(selector) {
    return document.querySelector(selector)?.getAttribute('content')
      ?? document.querySelector(selector)?.getAttribute('href')
  }

  it('names the song, language, and band in the first HTML', async () => {
    await mountSong(song)

    expect(screen.getByText('brand')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Вампир' })).toBeInTheDocument()
    expect(screen.getByText('music.languages.ru')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'music.back' })).toHaveAttribute('href', '/music')
    expect(pageTitle()).toBe('Вампир — D.E.R.F.')
    expect(metaContent('meta[name="description"]')).toBe(
      'Вампир — music.languages.ru · music.authors.alexeyDobrov · 2003',
    )
    expect(metaContent('meta[property="og:image"]')).toBe(`${SITE_ORIGIN}${HERO_PHOTO_URL}`)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText(/2003/)).toBeInTheDocument()
  })

  it('shows the published duration and omits a studio credit the song does not have', async () => {
    await mountSong({ ...song, duration: '3:41' })

    expect(screen.getByText('music.duration: 3:41')).toBeInTheDocument()
    expect(screen.queryByText(/Captain Drake/)).not.toBeInTheDocument()
  })

  it('shows the studio duration, year, and recording credit on a studio song page', async () => {
    await mountSong({
      ...song,
      slug: 'hideout',
      title: 'Hideout',
      language: 'en',
      year_label: '2015',
      duration: '3:51',
      recording_credit: (
        'Recorded, mixed, and mastered with Dasha Nikulina, Dmitry Prokopyev, '
        + 'and Captain Drake recording studio.'
      ),
    })

    expect(screen.getByText(/2015/)).toBeInTheDocument()
    expect(screen.getByText('music.duration: 3:51')).toBeInTheDocument()
    expect(screen.getByText(/Captain Drake recording studio/)).toBeInTheDocument()
  })

  it('ships a song description with Open Graph and Twitter tags', async () => {
    await mountSong({
      ...song,
      slug: 'hideout',
      title: 'Hideout',
      language: 'en',
      year_label: '2015',
      duration: '3:51',
      is_live: true,
      recording_credit: 'Recorded at Captain Drake.',
      image_url: '/assets/gallery/videos/vk-456239189.jpg',
    })

    const description = 'Hideout — music.languages.en · music.authors.alexeyDobrov · 2015. music.playedLive. music.duration: 3:51. Recorded at Captain Drake.'
    expect(metaContent('meta[name="description"]')).toBe(description)
    expect(metaContent('meta[property="og:title"]')).toBe('Hideout — D.E.R.F.')
    expect(metaContent('meta[property="og:description"]')).toBe(description)
    expect(metaContent('meta[property="og:url"]')).toBe(`${SITE_ORIGIN}/ru/music/hideout`)
    expect(metaContent('meta[property="og:locale"]')).toBe('ru_RU')
    expect(metaContent('meta[property="og:image"]')).toBe(
      `${SITE_ORIGIN}/assets/gallery/videos/vk-456239189.jpg`,
    )
    expect(metaContent('meta[name="twitter:card"]')).toBe('summary_large_image')
    expect(metaContent('meta[name="twitter:title"]')).toBe('Hideout — D.E.R.F.')
    expect(metaContent('meta[name="twitter:description"]')).toBe(description)
    expect(metaContent('meta[name="twitter:image"]')).toBe(
      `${SITE_ORIGIN}/assets/gallery/videos/vk-456239189.jpg`,
    )
    expect(document.querySelector('link[rel="canonical"]')).toBeNull()
  })

  it('shows the full song still instead of a cropped frame', async () => {
    await mountSong({ ...song, image_url: '/assets/gallery/videos/vk-456239185.jpg' })

    const image = screen.getByRole('img', { name: 'Вампир' })
    expect(image).toHaveAttribute('src', '/assets/gallery/videos/vk-456239185.jpg')
    expect(image).toHaveClass('object-contain')
    expect(image).not.toHaveClass('object-cover')
    expect(image).not.toHaveClass('aspect-[16/10]')
  })

  it('keeps the music list title when the song is not in the catalogue', async () => {
    await mountSong(null, { missing: true })

    expect(screen.getByText('music.missing')).toBeInTheDocument()
    expect(pageTitle()).toBe('sections.music — D.E.R.F.')
    expect(metaContent('meta[name="description"]')).toBe('meta.pages.music')
  })

  it('says when the song could not be loaded', async () => {
    await mountSong(null, { failed: true })

    expect(screen.getByText('status.failed')).toBeInTheDocument()
    expect(screen.queryByText('music.missing')).not.toBeInTheDocument()
    expect(pageTitle()).toBe('sections.music — D.E.R.F.')
    expect(metaContent('meta[name="description"]')).toBe('meta.pages.music')
  })

  it('embeds the published Hideout clip on the song page', async () => {
    await mountSong({
      ...song,
      slug: 'hideout',
      title: 'Hideout',
      language: 'en',
      playback_url: 'https://vkvideo.ru/video-211531138_456239189',
    })

    expect(screen.getByTitle('Hideout')).toHaveAttribute(
      'src',
      'https://vk.com/video_ext.php?oid=-211531138&id=456239189&hd=2',
    )
    expect(screen.queryByLabelText('Hideout')).not.toBeInTheDocument()
  })

  it('plays a site-hosted recording on the song page', async () => {
    await mountSong({
      ...song,
      slug: 'hideout',
      title: 'Hideout',
      language: 'en',
      playback_url: '/assets/audio/hideout.mp3',
    })

    expect(screen.getByLabelText('Hideout')).toHaveAttribute('src', '/assets/audio/hideout.mp3')
    expect(screen.queryByTitle('Hideout')).not.toBeInTheDocument()
  })

  it('keeps the song still as the poster until the visitor starts the video', async () => {
    await mountSong({
      ...song,
      image_url: '/assets/gallery/videos/vk-456239185.jpg',
      playback_url: 'https://vkvideo.ru/video-211531138_456239185',
    })

    expect(screen.getByRole('img', { name: 'Вампир' })).toHaveAttribute(
      'src',
      '/assets/gallery/videos/vk-456239185.jpg',
    )
    expect(screen.queryByTitle('Вампир')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Вампир' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'music.lyrics' })).toHaveAttribute(
      'href',
      'https://vk.com/@derfmusic-teksty-pesen-derf',
    )

    fireEvent.click(screen.getByRole('button', { name: 'actions.play' }))

    expect(screen.queryByRole('img', { name: 'Вампир' })).not.toBeInTheDocument()
    expect(screen.getByTitle('Вампир')).toHaveAttribute(
      'src',
      'https://vk.com/video_ext.php?oid=-211531138&id=456239185&hd=2&autoplay=1',
    )
    expect(screen.getByRole('heading', { name: 'Вампир' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'music.lyrics' })).toBeInTheDocument()
  })

  it('keeps the still above a site-hosted audio control on the song page', async () => {
    await mountSong({
      ...song,
      slug: 'hideout',
      title: 'Hideout',
      language: 'en',
      image_url: '/assets/gallery/videos/vk-456239189.jpg',
      playback_url: '/assets/audio/hideout.mp3',
    })

    expect(screen.getByRole('img', { name: 'Hideout' })).toHaveAttribute(
      'src',
      '/assets/gallery/videos/vk-456239189.jpg',
    )
    expect(screen.getByLabelText('Hideout')).toHaveAttribute('src', '/assets/audio/hideout.mp3')
    expect(screen.queryByTitle('Hideout')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'actions.play' })).not.toBeInTheDocument()
  })

  it('embeds a published song video on the song page', async () => {
    await mountSong({
      ...song,
      slug: 'vollstandig',
      title: 'Vollständig',
      language: 'de',
      playback_url: 'https://www.youtube.com/watch?v=TTzgTo5lWBg',
    })

    expect(screen.getByTitle('Vollständig')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/TTzgTo5lWBg',
    )
    expect(screen.queryByLabelText('Vollständig')).not.toBeInTheDocument()
  })

  it('omits the player when the song has no on-site playback URL', async () => {
    await mountSong(song)

    expect(screen.queryByLabelText('Вампир')).not.toBeInTheDocument()
    expect(screen.queryByTitle('Вампир')).not.toBeInTheDocument()
  })

  it('shows the published lyrics on the song page and keeps the VK source link', async () => {
    const lyrics = 'Fixture line one\nFixture line two'
    await mountSong({ ...song, lyrics })

    expect(screen.getByText('music.lyricsTitle')).toBeInTheDocument()
    expect(screen.getByText(/Fixture line one/)).toHaveClass('whitespace-pre-wrap')
    expect(screen.getByText(/Fixture line two/)).toBeInTheDocument()
    expect(metaContent('meta[name="description"]')).not.toContain('Fixture line one')
    expect(screen.getByRole('link', { name: 'music.lyrics' })).toHaveAttribute(
      'href',
      'https://vk.com/@derfmusic-teksty-pesen-derf',
    )
  })

  it('omits the lyrics block when the song has no published text', async () => {
    await mountSong({
      ...song,
      slug: 'lovets',
      title: 'Ловец',
      is_live: true,
      lyrics: null,
      source_url: 'https://vkvideo.ru/@derfmusic/all',
    })

    expect(screen.queryByText('music.lyricsTitle')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'music.liveVideo' })).toHaveAttribute(
      'href',
      'https://vkvideo.ru/@derfmusic/all',
    )
  })

  it('shows the live year and published duration on a live song page', async () => {
    await mountSong({
      ...song,
      slug: 'lovets',
      title: 'Ловец',
      author: null,
      year_label: '2026',
      duration: '3:57',
      is_live: true,
    })

    expect(screen.getByText(/2026/)).toBeInTheDocument()
    expect(screen.getByText('music.playedLive')).toBeInTheDocument()
    expect(screen.getByText('music.duration: 3:57')).toBeInTheDocument()
    expect(screen.queryByText(/Captain Drake/)).not.toBeInTheDocument()
  })
})

describe('song details static paths', () => {
  it('lists every catalogued slug for static export', async () => {
    const paths = await getStaticPaths()
    expect(paths.fallback).toBe(false)
    expect(paths.paths.some((entry) => entry.params.slug === 'vampir')).toBe(true)
  })

  it('returns translations without embedding API data in static props', async () => {
    const result = await getStaticProps({ locale: 'ru' })
    expect(result.props._nextI18Next.initialLocale).toBe('ru')
    expect(result.props.song).toBeUndefined()
  })
})