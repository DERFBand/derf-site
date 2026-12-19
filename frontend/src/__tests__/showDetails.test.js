jest.mock('next/router', () => ({
  useRouter: () => ({ locale: 'ru', query: { id: '18' }, isReady: true }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'ru' } }),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({ siteName: 'D.E.R.F.' }),
}))

jest.mock('../lib/contentApi', () => ({
  fetchEvents: jest.fn(),
}))

import { render, screen, waitFor } from '@testing-library/react'

import ShowDetails from '../pages/shows/[id]'
import { fetchEvents } from '../lib/contentApi'

describe('show details', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('shows the concert information opened from the upcoming list', async () => {
    fetchEvents.mockResolvedValueOnce([
      {
        id: 18,
        title: 'Свежесть Фест',
        venue: 'Fish Fabrique Craft & Music Bar',
        city: 'Санкт-Петербург',
        start_at: '2026-12-19T19:00:00',
        ticket_url: 'https://vk.cc/d0pF1t',
        description: 'Вход через арку на Лиговском проспекте, 53.',
      },
    ])

    render(<ShowDetails />)

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Свежесть Фест' })).toBeInTheDocument())
    expect(fetchEvents).toHaveBeenCalledWith('ru')
    expect(screen.getByText('Fish Fabrique Craft & Music Bar · Санкт-Петербург')).toBeInTheDocument()
    expect(screen.getByText('Вход через арку на Лиговском проспекте, 53.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'actions.tickets' })).toHaveAttribute('href', 'https://vk.cc/d0pF1t')
    expect(screen.getByRole('link', { name: 'shows.back' })).toHaveAttribute('href', '/shows')
  })

  it('says when the concert is not in the list', async () => {
    fetchEvents.mockResolvedValueOnce([])
    render(<ShowDetails />)
    await waitFor(() => expect(screen.getByText('shows.missing')).toBeInTheDocument())
  })
})
