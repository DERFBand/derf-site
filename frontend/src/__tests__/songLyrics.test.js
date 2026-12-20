import { render, screen } from '@testing-library/react'

import SongLyrics from '../components/SongLyrics'

describe('SongLyrics', () => {
  it('renders lyric lines with preserved breaks', () => {
    const lyrics = 'Fixture line one\nFixture line two'
    const { container } = render(<SongLyrics lyrics={lyrics} />)

    expect(container.textContent).toBe(lyrics)
    expect(container.firstChild).toHaveClass('whitespace-pre-wrap')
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
