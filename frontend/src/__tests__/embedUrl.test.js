import { embedLayout, embedSrc } from '../lib/embedUrl'

describe('embedSrc', () => {
  it('maps VK Video watch URLs to the VK embed player', () => {
    expect(embedSrc('https://vkvideo.ru/video-211531138_456239124')).toBe(
      'https://vk.com/video_ext.php?oid=-211531138&id=456239124&hd=2',
    )
  })

  it('maps YouTube watch URLs to the YouTube embed player', () => {
    expect(embedSrc('https://www.youtube.com/watch?v=ct5OkX1hUqU')).toBe(
      'https://www.youtube.com/embed/ct5OkX1hUqU',
    )
    expect(embedSrc('https://www.youtube.com/watch?v=_8eiORZbt0I')).toBe(
      'https://www.youtube.com/embed/_8eiORZbt0I',
    )
  })

  it('keeps Spotify embed URLs unchanged', () => {
    const url = 'https://open.spotify.com/embed/album/6U0hMO7CqsU423dulxNl8Y'
    expect(embedSrc(url)).toBe(url)
  })

  it('builds Spotify embed URLs from public album links', () => {
    expect(embedSrc('https://open.spotify.com/album/2J79c26jw3fviDgsM2tDVl')).toBe(
      'https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl',
    )
  })

  it('returns null for non-streaming pages', () => {
    expect(embedSrc('https://vk.com/@derfmusic-teksty-pesen-derf')).toBeNull()
  })
})

describe('embedLayout', () => {
  it('marks Spotify players as audio layout', () => {
    expect(embedLayout('https://open.spotify.com/embed/album/6U0hMO7CqsU423dulxNl8Y')).toBe('audio')
  })

  it('marks video hosts as video layout', () => {
    expect(embedLayout('https://www.youtube.com/watch?v=ct5OkX1hUqU')).toBe('video')
  })
})