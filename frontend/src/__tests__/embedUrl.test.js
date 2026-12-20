import {
  canPlayOnSite,
  embedLayout,
  embedSrc,
  playsAudioOnSite,
  playsVideoOnSite,
  siteAudioSrc,
} from '../lib/embedUrl'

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

  it('returns null for a site-hosted audio file so the iframe helper stays iframe-only', () => {
    expect(embedSrc('/assets/audio/hideout.mp3')).toBeNull()
  })

  it('adds autoplay to a YouTube embed after a visitor starts playback', () => {
    expect(embedSrc('https://www.youtube.com/watch?v=TTzgTo5lWBg', { autoPlay: true })).toBe(
      'https://www.youtube.com/embed/TTzgTo5lWBg?autoplay=1',
    )
  })
})

describe('siteAudioSrc', () => {
  it('returns a site-hosted audio path', () => {
    expect(siteAudioSrc('/assets/audio/hideout.mp3')).toBe('/assets/audio/hideout.mp3')
  })

  it('rejects a Band.link page, a parent path, and a remote file', () => {
    expect(siteAudioSrc('https://band.link/UXd3W')).toBeNull()
    expect(siteAudioSrc('/assets/audio/../secret.mp3')).toBeNull()
    expect(siteAudioSrc('https://example.com/hideout.mp3')).toBeNull()
  })
})

describe('canPlayOnSite', () => {
  it('accepts a site-hosted audio file and a YouTube watch URL', () => {
    expect(canPlayOnSite('/assets/audio/hideout.mp3')).toBe(true)
    expect(canPlayOnSite('https://www.youtube.com/watch?v=TTzgTo5lWBg')).toBe(true)
  })

  it('rejects a Band.link smart link', () => {
    expect(canPlayOnSite('https://band.link/UXd3W')).toBe(false)
  })
})

describe('embedLayout', () => {
  it('marks Spotify players as audio layout', () => {
    expect(embedLayout('https://open.spotify.com/embed/album/6U0hMO7CqsU423dulxNl8Y')).toBe('audio')
  })

  it('marks video hosts as video layout', () => {
    expect(embedLayout('https://www.youtube.com/watch?v=ct5OkX1hUqU')).toBe('video')
  })

  it('marks a site-hosted audio file as audio layout', () => {
    expect(embedLayout('/assets/audio/hideout.mp3')).toBe('audio')
  })
})

describe('playsVideoOnSite', () => {
  it('accepts a VK clip and a YouTube watch URL', () => {
    expect(playsVideoOnSite('https://vkvideo.ru/video-211531138_456239185')).toBe(true)
    expect(playsVideoOnSite('https://www.youtube.com/watch?v=TTzgTo5lWBg')).toBe(true)
  })

  it('rejects a site-hosted audio file and a Band.link page', () => {
    expect(playsVideoOnSite('/assets/audio/hideout.mp3')).toBe(false)
    expect(playsVideoOnSite('https://band.link/UXd3W')).toBe(false)
  })
})

describe('playsAudioOnSite', () => {
  it('accepts a site-hosted audio file and a Spotify embed', () => {
    expect(playsAudioOnSite('/assets/audio/hideout.mp3')).toBe(true)
    expect(playsAudioOnSite('https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl')).toBe(true)
  })

  it('rejects a VK clip and a Band.link page', () => {
    expect(playsAudioOnSite('https://vkvideo.ru/video-211531138_456239185')).toBe(false)
    expect(playsAudioOnSite('https://band.link/UXd3W')).toBe(false)
  })
})
