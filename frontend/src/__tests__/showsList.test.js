jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => children,
}))

jest.mock('next/router', () => ({
  useRouter: () => ({ locale: 'ru', isReady: true, query: {} }),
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

import { render, screen } from '@testing-library/react'

import Shows from '../pages/shows'

const upcomingConcert = {
  id: 14,
  title: 'D.E.R.F. на Underground Metal Fest XII',
  venue: 'Ионотека',
  city: 'Санкт-Петербург',
  start_at: '2026-12-30T18:00:00',
}

const pastConcert = {
  id: 13,
  title: 'D.E.R.F. на «Свежесть Фест», день 1',
  venue: 'Fish Fabrique Craft & Music Bar',
  city: 'Санкт-Петербург',
  start_at: '2026-12-19T19:00:00',
  source_url: 'https://vk.com/wall-211531138_1',
}

describe('shows list', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-12-20T12:00:00.000Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('opens each past and upcoming concert from its card', () => {
    render(
      <Shows
        initialEvents={[upcomingConcert, pastConcert]}
        catalogLang="ru"
      />,
    )

    expect(screen.getByRole('link', { name: /Underground Metal Fest XII/ })).toHaveAttribute('href', '/shows/14')
    expect(screen.getByRole('link', { name: /Свежесть Фест/ })).toHaveAttribute('href', '/shows/13')
    expect(screen.getByRole('link', { name: 'actions.source' })).toHaveAttribute(
      'href',
      'https://vk.com/wall-211531138_1',
    )
  })
})
