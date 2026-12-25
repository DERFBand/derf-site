import { render, screen } from '@testing-library/react'

import Hero from '../components/Hero'

jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, ...props }) => <a href={href} {...props}>{children}</a> }))
jest.mock('next-i18next', () => ({
  useTranslation: () => ({
    t: (key) => key,
    i18n: { language: 'en-GB' },
  }),
}))
jest.mock('../components/PlatformMark', () => () => null)

describe('hero layout', () => {
  it('tops-aligns the media card with the catalog row and stacks show cards', () => {
    const { container } = render(
      <Hero
        upcomingEvents={[
          { id: 1, title: 'Gig A', start_at: '2026-12-27T19:00:00', image_url: '/a.jpg' },
          { id: 2, title: 'Gig B', start_at: '2026-12-30T19:00:00', image_url: '/b.jpg' },
        ]}
      />,
    )

    const row = container.querySelector('[data-hero-catalog-row="true"]')
    expect(row).toBeTruthy()
    expect(row).toHaveClass('items-start')
    expect(row).not.toHaveClass('items-center')

    const catalogColumn = row.firstElementChild
    expect(catalogColumn).toHaveClass('grid-cols-1')
    expect(screen.getByRole('heading', { name: 'Gig A' }).closest('article')).toHaveAttribute(
      'data-prerender-upcoming',
      'true',
    )
    expect(screen.getByAltText('Gig A')).toHaveClass('object-cover')
  })
})