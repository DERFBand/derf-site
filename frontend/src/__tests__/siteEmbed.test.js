import { render, screen } from '@testing-library/react'

import SiteEmbed from '../components/SiteEmbed'

describe('SiteEmbed', () => {
  it('renders a full-width Spotify player for an album embed URL', () => {
    render(
      <SiteEmbed
        url="https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl"
        title="Vollständig"
      />,
    )

    const frame = screen.getByTitle('Vollständig')
    expect(frame.tagName).toBe('IFRAME')
    expect(frame).toHaveAttribute(
      'src',
      'https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl',
    )
    expect(frame).toHaveClass('w-full')
    expect(frame).toHaveClass('h-[352px]')
    expect(frame).not.toHaveClass('aspect-video')
  })

  it('renders a video player for a YouTube watch URL', () => {
    render(
      <SiteEmbed
        url="https://www.youtube.com/watch?v=ct5OkX1hUqU"
        title="Concert"
      />,
    )

    const frame = screen.getByTitle('Concert')
    expect(frame).toHaveAttribute('src', 'https://www.youtube.com/embed/ct5OkX1hUqU')
    expect(frame).toHaveClass('aspect-video')
    expect(frame).toHaveClass('w-full')
    expect(frame).not.toHaveClass('h-[352px]')
  })

  it('renders nothing when the URL cannot be embedded on the site', () => {
    const { container } = render(
      <SiteEmbed url="https://band.link/UXd3W" title="Vollständig" />,
    )

    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByTitle('Vollständig')).not.toBeInTheDocument()
  })
})
