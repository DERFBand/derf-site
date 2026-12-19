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

import { render, screen, waitFor } from '@testing-library/react'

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
})
