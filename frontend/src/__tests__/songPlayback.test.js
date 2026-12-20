jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'en-GB' } }),
}))

import { fireEvent, render, screen } from '@testing-library/react'

import SongPlayback from '../components/SongPlayback'

const still = '/assets/gallery/videos/vk-456239185.jpg'
const videoUrl = 'https://vkvideo.ru/video-211531138_456239185'
const youtubeUrl = 'https://www.youtube.com/watch?v=TTzgTo5lWBg'
const audioUrl = '/assets/audio/hideout.mp3'

describe('SongPlayback', () => {
  it('keeps a video still as the poster and does not mount the player yet', () => {
    render(<SongPlayback imageUrl={still} playbackUrl={videoUrl} title="Вампир" />)

    expect(screen.getByRole('img', { name: 'Вампир' })).toHaveAttribute('src', still)
    expect(screen.queryByTitle('Вампир')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'actions.play' })).toBeInTheDocument()
  })

  it('replaces the still with the video player after the visitor starts playback', () => {
    render(<SongPlayback imageUrl={still} playbackUrl={videoUrl} title="Вампир" />)

    fireEvent.click(screen.getByRole('button', { name: 'actions.play' }))

    expect(screen.queryByRole('img', { name: 'Вампир' })).not.toBeInTheDocument()
    expect(screen.getByTitle('Вампир')).toHaveAttribute(
      'src',
      'https://vk.com/video_ext.php?oid=-211531138&id=456239185&hd=2&autoplay=1',
    )
  })

  it('keeps the still and does not mount a video player for site-hosted audio', () => {
    render(<SongPlayback imageUrl={still} playbackUrl={audioUrl} title="Hideout" />)

    expect(screen.getByRole('img', { name: 'Hideout' })).toHaveAttribute('src', still)
    expect(screen.queryByRole('button', { name: 'actions.play' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Hideout')).not.toBeInTheDocument()
    expect(screen.queryByTitle('Hideout')).not.toBeInTheDocument()
  })

  it('shows the still when the song cannot play on the site', () => {
    render(
      <SongPlayback
        imageUrl={still}
        playbackUrl="https://band.link/UXd3W"
        title="Schmerz"
      />,
    )

    expect(screen.getByRole('img', { name: 'Schmerz' })).toHaveAttribute('src', still)
    expect(screen.queryByRole('button', { name: 'actions.play' })).not.toBeInTheDocument()
    expect(screen.queryByTitle('Schmerz')).not.toBeInTheDocument()
  })

  it('mounts the video player when a playable song has no still', () => {
    render(<SongPlayback playbackUrl={youtubeUrl} title="Vollständig" />)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByTitle('Vollständig')).toHaveAttribute(
      'src',
      'https://www.youtube.com/embed/TTzgTo5lWBg',
    )
  })

  it('renders nothing when the song has neither a still nor on-site playback', () => {
    const { container } = render(<SongPlayback title="Ловец" />)

    expect(container).toBeEmptyDOMElement()
  })
})
