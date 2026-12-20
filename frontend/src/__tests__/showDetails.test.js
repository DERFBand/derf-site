jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => children,
}))

jest.mock('next/router', () => ({
  useRouter: () => ({ locale: 'ru', query: { id: '18' }, isReady: true }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'ru' } }),
}))

jest.mock('next-i18next/serverSideTranslations', () => ({
  serverSideTranslations: jest.fn(async () => ({ _nextI18Next: { initialLocale: 'ru' } })),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({ siteName: 'D.E.R.F.' }),
}))

jest.mock('../lib/contentApi', () => ({
  fetchEvents: jest.fn(),
}))

import { render, screen } from '@testing-library/react'

import ShowDetails, { getServerSideProps } from '../pages/shows/[id]'
import { fetchEvents } from '../lib/contentApi'

const concert = {
  id: 18,
  title: 'Свежесть Фест',
  venue: 'Fish Fabrique Craft & Music Bar',
  city: 'Санкт-Петербург',
  start_at: '2026-12-19T19:00:00',
  ticket_url: 'https://vk.cc/d0pF1t',
  description: 'Вход через арку на Лиговском проспекте, 53.',
}

describe('show details', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-12-19T15:00:00.000Z'))
    document.querySelectorAll('title').forEach((node) => node.remove())
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  function pageTitle() {
    return document.querySelector('title')?.textContent ?? ''
  }

  function metaDescription() {
    return document.querySelector('meta[name="description"]')?.getAttribute('content') ?? ''
  }

  function metaContent(selector) {
    return document.querySelector(selector)?.getAttribute('content')
  }

  it('shows the concert information opened from the upcoming list', () => {
    const { container } = render(
      <ShowDetails event={concert} failed={false} metaDescription="Concert meta from the server" />,
    )

    expect(screen.getByRole('heading', { name: 'Свежесть Фест' })).toBeInTheDocument()
    expect(screen.getByText('19 декабря 2026 г. в 19:00')).toBeInTheDocument()
    expect(screen.getByText('Fish Fabrique Craft & Music Bar · Санкт-Петербург')).toBeInTheDocument()
    expect(screen.getByText('Вход через арку на Лиговском проспекте, 53.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'actions.tickets' })).toHaveAttribute('href', 'https://vk.cc/d0pF1t')
    expect(screen.getByRole('link', { name: 'shows.back' })).toHaveAttribute('href', '/shows')
    expect(pageTitle()).toBe('Свежесть Фест — D.E.R.F.')
    expect(metaDescription()).toBe('Concert meta from the server')
    expect(metaContent('meta[property="og:title"]')).toBe('Свежесть Фест — D.E.R.F.')
    expect(metaContent('meta[property="og:description"]')).toBe('Concert meta from the server')

    const jsonLd = container.querySelector('script[type="application/ld+json"]')
    expect(jsonLd).toBeTruthy()
    const payload = JSON.parse(jsonLd.textContent)
    expect(payload['@type']).toBe('MusicEvent')
    expect(payload.name).toBe('Свежесть Фест')
    expect(JSON.stringify(payload)).toContain('DERF')
  })

  it('shows the full concert poster instead of a cropped strip', () => {
    render(
      <ShowDetails
        event={{ ...concert, image_url: '/assets/gallery/photos/457239546.jpg' }}
        failed={false}
      />,
    )

    const image = screen.getByRole('img', { name: 'Свежесть Фест' })
    expect(image).toHaveAttribute('src', '/assets/gallery/photos/457239546.jpg')
    expect(image).toHaveClass('object-contain')
    expect(image).not.toHaveClass('object-cover')
    expect(image).not.toHaveClass('aspect-[16/10]')
  })

  it('keeps the concert facts and hides tickets after the start', () => {
    jest.setSystemTime(new Date('2026-12-19T17:00:00.000Z'))
    render(<ShowDetails event={concert} failed={false} />)

    expect(screen.getByRole('heading', { name: 'Свежесть Фест' })).toBeInTheDocument()
    expect(screen.getByText('19 декабря 2026 г. в 19:00')).toBeInTheDocument()
    expect(screen.getByText('Fish Fabrique Craft & Music Bar · Санкт-Петербург')).toBeInTheDocument()
    expect(screen.getByText('Вход через арку на Лиговском проспекте, 53.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'actions.tickets' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'shows.back' })).toHaveAttribute('href', '/shows')
  })

  it('keeps the list title when the concert is not in the catalogue', () => {
    render(<ShowDetails event={null} failed={false} />)

    expect(screen.getByText('shows.missing')).toBeInTheDocument()
    expect(pageTitle()).toBe('sections.shows — D.E.R.F.')
  })

  it('says when the concert list could not be loaded', () => {
    render(<ShowDetails event={null} failed />)

    expect(screen.getByText('status.failed')).toBeInTheDocument()
    expect(screen.queryByText('shows.missing')).not.toBeInTheDocument()
    expect(pageTitle()).toBe('sections.shows — D.E.R.F.')
  })
})

describe('show details server props', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('loads the concert named by the path before the page renders', async () => {
    fetchEvents.mockResolvedValueOnce([concert, { id: 13, title: 'Other show' }])

    await expect(getServerSideProps({ params: { id: '18' }, locale: 'ru' })).resolves.toEqual({
      props: {
        event: concert,
        failed: false,
        metaDescription:
          'Свежесть Фест — Fish Fabrique Craft & Music Bar · Санкт-Петербург. Вход через арку на Лиговском проспекте, 53.',
        _nextI18Next: { initialLocale: 'ru' },
      },
    })
    expect(fetchEvents).toHaveBeenCalledWith('ru')
  })

  it('returns not found when the path id is not in the list', async () => {
    fetchEvents.mockResolvedValueOnce([{ id: 13, title: 'Other show' }])

    await expect(getServerSideProps({ params: { id: '9999' }, locale: 'en-GB' })).resolves.toEqual({
      notFound: true,
    })
    expect(fetchEvents).toHaveBeenCalledWith('en')
  })

  it('marks the load as failed when the concert list cannot be read', async () => {
    fetchEvents.mockRejectedValueOnce(new Error('unavailable'))

    await expect(getServerSideProps({ params: { id: '18' }, locale: 'ru' })).resolves.toEqual({
      props: {
        event: null,
        failed: true,
        metaDescription: '',
        _nextI18Next: { initialLocale: 'ru' },
      },
    })
  })

  it('refuses a path that is not a concert id', async () => {
    await expect(getServerSideProps({ params: { id: 'fest' }, locale: 'ru' })).resolves.toEqual({
      notFound: true,
    })
    expect(fetchEvents).not.toHaveBeenCalled()
  })
})