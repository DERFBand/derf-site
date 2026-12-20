import { createRef } from 'react'
import { render, screen } from '@testing-library/react'

import SiteEmbed from '../components/SiteEmbed'

describe('SiteEmbed', () => {
  it('plays a site-hosted audio file with native controls', () => {
    render(<SiteEmbed url="/assets/audio/hideout.mp3" title="Hideout" />)
    const player = screen.getByLabelText('Hideout')
    expect(player.tagName).toBe('AUDIO')
    expect(player).toHaveAttribute('src', '/assets/audio/hideout.mp3')
    expect(player).toHaveAttribute('controls')
    expect(screen.queryByTitle('Hideout')).not.toBeInTheDocument()
  })

  it('keeps a YouTube recording in an on-site iframe', () => {
    render(<SiteEmbed url="https://www.youtube.com/watch?v=TTzgTo5lWBg" title="Vollständig" />)
    expect(screen.getByTitle('Vollständig')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/TTzgTo5lWBg',
    )
    expect(screen.queryByLabelText('Vollständig')).not.toBeInTheDocument()
  })

  it('starts native audio playback when the parent asks the player to play', () => {
    const play = jest.fn().mockResolvedValue(undefined)
    window.HTMLMediaElement.prototype.play = play
    const ref = createRef()
    render(<SiteEmbed ref={ref} url="/assets/audio/hideout.mp3" title="Hideout" />)
    ref.current.play()
    expect(play).toHaveBeenCalled()
  })

  it('starts a YouTube recording when the parent asks the player to play', () => {
    const ref = createRef()
    render(<SiteEmbed ref={ref} url="https://www.youtube.com/watch?v=TTzgTo5lWBg" title="Vollständig" />)
    ref.current.play()
    expect(screen.getByTitle('Vollständig')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/TTzgTo5lWBg?autoplay=1',
    )
  })

  it('keeps YouTube autoplay after the parent re-renders the player', () => {
    const ref = createRef()
    const { rerender } = render(
      <SiteEmbed ref={ref} url="https://www.youtube.com/watch?v=TTzgTo5lWBg" title="Vollständig" />,
    )
    ref.current.play()
    rerender(
      <SiteEmbed
        ref={ref}
        url="https://www.youtube.com/watch?v=TTzgTo5lWBg"
        title="Vollständig"
        className="mt-5"
      />,
    )
    expect(screen.getByTitle('Vollständig')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/TTzgTo5lWBg?autoplay=1',
    )
  })

  it('renders nothing for a Band.link page', () => {
    const { container } = render(<SiteEmbed url="https://band.link/UXd3W" title="Vollständig" />)
    expect(container).toBeEmptyDOMElement()
  })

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
