import { render, screen } from '@testing-library/react'

import SongLyrics from '../components/SongLyrics'

describe('SongLyrics', () => {
  it('renders published lyric lines with preserved breaks', () => {
    const lyrics = 'Чтобы не сбиться с пути,\nЯ не мечусь, я верю в судьбу;'
    const { container } = render(<SongLyrics lyrics={lyrics} />)

    expect(container.textContent).toBe(lyrics)
    expect(container.querySelector('a')).toBeNull()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('renders nothing when lyrics are empty', () => {
    const { container: empty } = render(<SongLyrics lyrics="" />)
    const { container: missing } = render(<SongLyrics lyrics={null} />)
    const { container: blank } = render(<SongLyrics lyrics={'   \n'} />)

    expect(empty).toBeEmptyDOMElement()
    expect(missing).toBeEmptyDOMElement()
    expect(blank).toBeEmptyDOMElement()
  })
})
