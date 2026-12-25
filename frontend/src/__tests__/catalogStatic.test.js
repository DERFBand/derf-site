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

import { render, screen, waitFor } from '@testing-library/react'

import Music, { getStaticProps as getMusicStaticProps } from '../pages/music'
import { fetchReleases, fetchSongs } from '../lib/contentApi'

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

describe('catalog pages', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('keeps catalogue data out of getStaticProps on /music', async () => {
    const result = await getMusicStaticProps({ locale: 'en-GB' })
    expect(result.props._nextI18Next.initialLocale).toBe('en-GB')
    expect(result.props.initialReleases).toBeUndefined()
  })

  it('loads catalogue titles from the API after mount', async () => {
    fetchReleases.mockResolvedValueOnce([{ id: 1, title: 'Save Your Life' }])
    fetchSongs.mockResolvedValueOnce([{ id: 2, title: 'Vollständig' }])
    render(<Music />)
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Save Your Life' })).toBeInTheDocument()
    })
    expect(screen.getByRole('heading', { name: 'Vollständig' })).toBeInTheDocument()
  })
})