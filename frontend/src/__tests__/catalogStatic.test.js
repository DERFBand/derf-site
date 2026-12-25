jest.mock('next/router', () => ({
  useRouter: () => ({
    locale: 'en-GB',
    defaultLocale: 'en-GB',
    asPath: '/music',
    isReady: true,
  }),
}))

jest.mock('next-i18next/serverSideTranslations', () => ({
  serverSideTranslations: jest.fn(async (locale) => ({ _nextI18Next: { initialLocale: locale } })),
}))

jest.mock('../lib/contentServer', () => ({
  loadMusicCatalog: jest.fn(),
  loadPressItems: jest.fn(),
  loadEvents: jest.fn(),
  loadMediaList: jest.fn(),
  loadHomeContent: jest.fn(),
  loadSongs: jest.fn(),
  loadSortedMedia: jest.fn(),
  loadSiteLinks: jest.fn(),
  loadFeaturedMedia: jest.fn(),
  buildCatalogStaticResult: jest.requireActual('../lib/contentServer').buildCatalogStaticResult,
  CATALOG_REVALIDATE_SECONDS: 300,
  CATALOG_FAILED_REVALIDATE_SECONDS: 60,
}))

import { render, screen } from '@testing-library/react'

import Music, { getStaticProps as getMusicStaticProps } from '../pages/music'
import { loadMusicCatalog } from '../lib/contentServer'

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
})