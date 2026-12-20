jest.mock('next/router', () => ({
  useRouter: () => ({
    locale: 'en-GB',
    defaultLocale: 'en-GB',
    asPath: '/music',
    isReady: true,
  }),
}))

jest.mock('next-i18next/serverSideTranslations', () => ({
  serverSideTranslations: jest.fn(async () => ({ _nextI18Next: { initialLocale: 'en-GB' } })),
}))

jest.mock('../lib/contentServer', () => ({
  loadMusicCatalog: jest.fn(),
  loadPressItems: jest.fn(),
  loadEvents: jest.fn(),
  loadMediaList: jest.fn(),
  loadHomeContent: jest.fn(),
  loadSongs: jest.fn(),
  buildCatalogStaticResult: jest.requireActual('../lib/contentServer').buildCatalogStaticResult,
  CATALOG_REVALIDATE_SECONDS: 300,
  CATALOG_FAILED_REVALIDATE_SECONDS: 60,
}))

import { render, screen } from '@testing-library/react'

import Music, { getStaticProps as getMusicStaticProps } from '../pages/music'
import {
  loadMusicCatalog,
} from '../lib/contentServer'

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'en-GB' } }),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({ siteName: 'D.E.R.F.' }),
}))

jest.mock('../lib/contentApi', () => ({
  fetchReleases: jest.fn(),
  fetchSongs: jest.fn(),
}))

describe('catalog static HTML', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('embeds music catalogue data in getStaticProps', async () => {
    loadMusicCatalog.mockResolvedValueOnce({
      releases: [{ id: 1, title: 'Save Your Life' }],
      songs: [{ id: 2, title: 'Vollständig' }],
    })
    const result = await getMusicStaticProps({ locale: 'en-GB' })
    expect(result.props.initialReleases[0].title).toBe('Save Your Life')
    expect(result.props.initialSongs[0].title).toBe('Vollständig')
    expect(result.props.catalogLang).toBe('en')
    expect(result.revalidate).toBe(300)
  })

  it('renders catalogue titles without a loading placeholder when static data is present', () => {
    render(
      <Music
        initialReleases={[{ id: 1, title: 'Save Your Life' }]}
        initialSongs={[{ id: 2, title: 'Vollständig' }]}
        catalogLang="en"
      />,
    )
    expect(screen.getByRole('heading', { name: 'Save Your Life' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Vollständig' })).toBeInTheDocument()
    expect(screen.queryByText('status.loading')).not.toBeInTheDocument()
  })

  it('renders release players from static catalogue data without a loading placeholder', () => {
    render(
      <Music
        initialReleases={[
          {
            id: 1,
            title: 'Vollständig',
            playback_url: 'https://www.youtube.com/watch?v=TTzgTo5lWBg',
          },
          {
            id: 2,
            title: 'Hideout',
            playback_url: '/assets/audio/hideout.mp3',
          },
        ]}
        initialSongs={[]}
        catalogLang="en"
      />,
    )
    expect(screen.getByTitle('Vollständig')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/TTzgTo5lWBg',
    )
    expect(screen.getByLabelText('Hideout')).toHaveAttribute('src', '/assets/audio/hideout.mp3')
    expect(screen.queryByText('status.loading')).not.toBeInTheDocument()
  })

  it('states a missing streaming service from static catalogue data', () => {
    render(
      <Music
        initialReleases={[
          {
            id: 1,
            title: 'Vollständig',
            streaming_links: [
              { service: 'spotify', url: 'https://open.spotify.com/album/2J79c26jw3fviDgsM2tDVl' },
              { service: 'youtube-music', url: 'https://music.youtube.com/watch?v=TTzgTo5lWBg' },
            ],
            unavailable_services: ['zvuk'],
          },
        ]}
        initialSongs={[]}
        catalogLang="en"
      />,
    )
    expect(screen.getByRole('link', { name: 'music.services.spotify' })).toHaveAttribute(
      'href',
      'https://open.spotify.com/album/2J79c26jw3fviDgsM2tDVl',
    )
    expect(screen.getByRole('link', { name: 'music.services.youtube-music' })).toHaveAttribute(
      'href',
      'https://music.youtube.com/watch?v=TTzgTo5lWBg',
    )
    expect(screen.getByText('music.youtubeMusicTopic')).toBeInTheDocument()
    expect(screen.getByText('music.notOnService')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'music.services.zvuk' })).not.toBeInTheDocument()
    expect(screen.queryByText('status.loading')).not.toBeInTheDocument()
  })

  it('renders song-card players from static catalogue data', () => {
    render(
      <Music
        initialReleases={[]}
        initialSongs={[
          {
            id: 1,
            title: 'Hideout',
            playback_url: 'https://vkvideo.ru/video-211531138_456239189',
          },
          {
            id: 2,
            title: 'Vollständig',
            playback_url: 'https://www.youtube.com/watch?v=TTzgTo5lWBg',
          },
        ]}
        catalogLang="en"
      />,
    )
    expect(screen.getByTitle('Hideout')).toHaveAttribute(
      'src',
      'https://vk.com/video_ext.php?oid=-211531138&id=456239189&hd=2',
    )
    expect(screen.getByTitle('Vollständig')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/TTzgTo5lWBg',
    )
    expect(screen.queryByText('status.loading')).not.toBeInTheDocument()
  })
})
