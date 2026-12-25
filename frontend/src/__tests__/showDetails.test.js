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

import { render, screen, waitFor } from '@testing-library/react'

import ShowDetails, { getStaticPaths, getStaticProps } from '../pages/shows/[id]'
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

async function renderShow(events) {
  fetchEvents.mockResolvedValueOnce(events)
  render(<ShowDetails />)
  if (events.find((item) => String(item.id) === '18')) {
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Свежесть Фест' })).toBeInTheDocument())
  }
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

  it('shows the concert information opened from the upcoming list', async () => {
    fetchEvents.mockResolvedValueOnce([concert, { id: 13, title: 'Other show' }])
    const { container } = render(<ShowDetails />)
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Свежесть Фест' })).toBeInTheDocument())

    expect(screen.getByText('19 декабря 2026 г. в 19:00')).toBeInTheDocument()
    expect(screen.getByText('Fish Fabrique Craft & Music Bar · Санкт-Петербург')).toBeInTheDocument()
    expect(screen.getByText('Вход через арку на Лиговском проспекте, 53.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'actions.tickets' })).toHaveAttribute('href', 'https://vk.cc/d0pF1t')
    expect(screen.getByRole('link', { name: 'shows.back' })).toHaveAttribute('href', '/shows')
    expect(pageTitle()).toBe('Свежесть Фест — D.E.R.F.')
    expect(metaDescription()).toContain('Свежесть Фест')
    expect(metaContent('meta[property="og:title"]')).toBe('Свежесть Фест — D.E.R.F.')
    expect(metaContent('meta[property="og:description"]')).toContain('Свежесть Фест')

    const jsonLd = container.querySelector('script[type="application/ld+json"]')
    expect(jsonLd).toBeTruthy()
    const payload = JSON.parse(jsonLd.textContent)
    expect(payload['@type']).toBe('MusicEvent')
    expect(payload.name).toBe('Свежесть Фест')
    expect(JSON.stringify(payload)).toContain('DERF')
    expect(fetchEvents).toHaveBeenCalledWith('ru')
  })

  it('shows the full concert poster instead of a cropped strip', async () => {
    fetchEvents.mockResolvedValueOnce([{ ...concert, image_url: '/assets/gallery/photos/457239546.jpg' }])
    render(<ShowDetails />)
    await waitFor(() => expect(screen.getByRole('img', { name: 'Свежесть Фест' })).toBeInTheDocument())

    const image = screen.getByRole('img', { name: 'Свежесть Фест' })
    expect(image).toHaveAttribute('src', '/assets/gallery/photos/457239546.jpg')
    expect(image).toHaveClass('object-contain')
    expect(image).not.toHaveClass('object-cover')
    expect(image).not.toHaveClass('aspect-[16/10]')
  })

  it('keeps the concert facts and hides tickets after the start', async () => {
    jest.setSystemTime(new Date('2026-12-19T17:00:00.000Z'))
    await renderShow([concert])

    expect(screen.getByText('19 декабря 2026 г. в 19:00')).toBeInTheDocument()
    expect(screen.getByText('Fish Fabrique Craft & Music Bar · Санкт-Петербург')).toBeInTheDocument()
    expect(screen.getByText('Вход через арку на Лиговском проспекте, 53.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'actions.tickets' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'shows.back' })).toHaveAttribute('href', '/shows')
  })

  it('keeps the list title when the concert is not in the catalogue', async () => {
    fetchEvents.mockResolvedValueOnce([{ id: 13, title: 'Other show' }])
    render(<ShowDetails />)
    await waitFor(() => expect(screen.getByText('shows.missing')).toBeInTheDocument())

    expect(pageTitle()).toBe('sections.shows — D.E.R.F.')
  })

  it('says when the concert list could not be loaded', async () => {
    fetchEvents.mockRejectedValueOnce(new Error('unavailable'))
    render(<ShowDetails />)
    await waitFor(() => expect(screen.getByText('status.failed')).toBeInTheDocument())

    expect(screen.queryByText('shows.missing')).not.toBeInTheDocument()
    expect(pageTitle()).toBe('sections.shows — D.E.R.F.')
  })
})

describe('show details static paths', () => {
  it('uses blocking fallback when the catalog has no numeric ids', async () => {
    const paths = await getStaticPaths()
    expect(paths.fallback).toBe('blocking')
  })

  it('returns translations without embedding API data in static props', async () => {
    const result = await getStaticProps({ locale: 'ru' })
    expect(result.props._nextI18Next.initialLocale).toBe('ru')
    expect(result.props.event).toBeUndefined()
  })
})