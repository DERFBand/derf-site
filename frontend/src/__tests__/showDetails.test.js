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

jest.mock('next-i18next/serverSideTranslations', () => ({
  serverSideTranslations: jest.fn(async () => ({ _nextI18Next: { initialLocale: 'en-GB' } })),
}))

import { render, screen, waitFor } from '@testing-library/react'

import ShowDetails, { getServerSideProps } from '../pages/shows/[id]'
import { fetchEvents } from '../lib/contentApi'
import { API_BASE_URL } from '../lib/api'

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

describe('show details server props', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = jest.fn()
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  it('returns not found when the show id is not a concert', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ id: 18, title: 'Свежесть Фест' }],
    })

    await expect(getServerSideProps({ params: { id: '9999' }, locale: 'en-GB' })).resolves.toEqual({
      notFound: true,
    })
    expect(global.fetch).toHaveBeenCalledWith(`${API_BASE_URL}/api/v1/events?lang=en`)
  })

  it('returns not found when the show id is not a number', async () => {
    await expect(getServerSideProps({ params: { id: 'tour' }, locale: 'en-GB' })).resolves.toEqual({
      notFound: true,
    })
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('loads translations when the concert is in the list', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ id: 18, title: 'Свежесть Фест' }],
    })

    await expect(getServerSideProps({ params: { id: '18' }, locale: 'ru' })).resolves.toEqual({
      props: { _nextI18Next: { initialLocale: 'en-GB' } },
    })
    expect(global.fetch).toHaveBeenCalledWith(`${API_BASE_URL}/api/v1/events?lang=ru`)
  })

  it('still loads the page when the events API cannot be reached', async () => {
    global.fetch.mockRejectedValueOnce(new Error('offline'))

    await expect(getServerSideProps({ params: { id: '18' }, locale: 'en-GB' })).resolves.toEqual({
      props: { _nextI18Next: { initialLocale: 'en-GB' } },
    })
  })
})
