jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }),
}))

jest.mock('next/router', () => ({
  useRouter: () => ({
    locale: 'en',
    pathname: '/music',
    asPath: '/music',
    push: jest.fn(),
  }),
}))

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null, logout: jest.fn(), loading: false }),
}))

import { fireEvent, render, screen } from '@testing-library/react'

import EventCard from '../components/EventCard'
import Header from '../components/Header'
import Hero from '../components/Hero'
import MediaGrid from '../components/MediaGrid'

describe('components', () => {
  it('renders EventCard with actions', () => {
    render(
      <EventCard
        event={{
          title: 'Show',
          venue: 'Club',
          city: 'City',
          start_at: '2030-01-01T10:00:00',
          ticket_url: 'https://ticket',
          source_url: 'https://source',
        }}
      />
    )
    expect(screen.getByText('Show')).toBeInTheDocument()
    expect(screen.getByText('actions.tickets')).toBeInTheDocument()
    expect(screen.getByText('actions.source')).toBeInTheDocument()
  })

  it('renders MediaGrid list and null on empty', () => {
    const { rerender } = render(<MediaGrid items={[{ id: 1, url: 'https://m', media_type: 'photo' }]} />)
    expect(screen.getByRole('link')).toBeInTheDocument()
    rerender(<MediaGrid items={[]} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('opens a video as a video and uses the local thumbnail as the image', () => {
    render(
      <MediaGrid
        items={[{
          id: 2,
          media_type: 'video',
          url: 'https://vkvideo.ru/video-211531138_456239191',
          thumbnail_url: '/assets/gallery/videos/vk-456239191.jpg',
          title: 'Time of Requital',
        }]}
      />
    )
    expect(screen.getByRole('link')).toHaveAttribute('href', 'https://vkvideo.ru/video-211531138_456239191')
    expect(screen.getByRole('img')).toHaveAttribute('src', '/assets/gallery/videos/vk-456239191.jpg')
  })

  it('points an uploaded photo at the API host that stores the file', () => {
    render(
      <MediaGrid
        items={[{
          id: 3,
          media_type: 'photo',
          url: '/media/uploaded.jpg',
          thumbnail_url: '/media/uploaded-thumb.jpg',
          title: 'Uploaded',
        }]}
      />
    )
    expect(screen.getByRole('link')).toHaveAttribute('href', 'http://localhost:8000/media/uploaded.jpg')
    expect(screen.getByRole('img')).toHaveAttribute('src', 'http://localhost:8000/media/uploaded-thumb.jpg')
  })

  it('renders Hero primary sections', () => {
    render(<Hero latestRelease={{ title: 'Rel' }} nextEvent={{ title: 'Event' }} />)
    expect(screen.getAllByText('Rel').length).toBeGreaterThan(0)
    expect(screen.getByText('Event')).toBeInTheDocument()
    expect(screen.queryByText('actions.tickets')).not.toBeInTheDocument()
  })

  it('uses the concert photo instead of the logo placeholder', () => {
    const { container } = render(<Hero latestRelease={{ title: 'Rel' }} nextEvent={{ title: 'Event' }} />)
    const painted = Array.from(container.querySelectorAll('[style]')).map((node) => node.getAttribute('style') || '')
    expect(painted.some((style) => style.includes('/assets/bg-hero.jpg'))).toBe(true)
    expect(painted.some((style) => style.includes('logo-placeholder'))).toBe(false)
  })

  it('renders a ticket link on the next show when the band published one', () => {
    render(
      <Hero
        latestRelease={{ title: 'Rel' }}
        nextEvent={{
          title: 'Event',
          venue: 'Fish Fabrique Craft & Music Bar',
          city: 'Saint Petersburg',
          ticket_url: 'https://vk.cc/d0pF1t',
        }}
      />
    )
    expect(screen.getByRole('link', { name: 'actions.tickets' })).toHaveAttribute('href', 'https://vk.cc/d0pF1t')
  })

  it('renders Header and switches to text logo on image error', () => {
    render(<Header />)
    const img = screen.getByRole('img')
    fireEvent.error(img)
    expect(screen.getByText('brand')).toBeInTheDocument()
  })
})
