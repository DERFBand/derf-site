const YOUTUBE_PATTERNS = [
  /(?:youtube\.com\/watch\?[^#]*v=|youtube\.com\/embed\/|youtu\.be\/)([\w-]{11})/i,
  /youtube\.com\/shorts\/([\w-]{11})/i,
]

const VK_VIDEO_PATTERN = /(?:vkvideo\.ru|vk\.com)\/video(-?\d+)_(\d+)/i

const SPOTIFY_EMBED_PATTERN = /open\.spotify\.com\/embed\//i

const SITE_AUDIO_PATTERN = /^\/assets\/audio\/[A-Za-z0-9._-]+\.(mp3|ogg|wav|m4a)$/i

function youtubeEmbedSrc(url, autoPlay) {
  for (const pattern of YOUTUBE_PATTERNS) {
    const match = url.match(pattern)
    if (match) {
      const src = `https://www.youtube.com/embed/${match[1]}`
      return autoPlay ? `${src}?autoplay=1` : src
    }
  }
  return null
}

function vkEmbedSrc(url, autoPlay) {
  const match = url.match(VK_VIDEO_PATTERN)
  if (!match) return null
  const owner = match[1].startsWith('-') ? match[1] : `-${match[1]}`
  const src = `https://vk.com/video_ext.php?oid=${owner}&id=${match[2]}&hd=2`
  return autoPlay ? `${src}&autoplay=1` : src
}

function spotifyEmbedSrc(url) {
  if (!url || !url.includes('open.spotify.com')) return null
  if (SPOTIFY_EMBED_PATTERN.test(url)) return url
  const match = url.match(/open\.spotify\.com\/(album|track|playlist|episode)\/([A-Za-z0-9]+)/)
  if (!match) return null
  return `https://open.spotify.com/embed/${match[1]}/${match[2]}`
}

/** Return a site-hosted audio path, or null when the URL is not a local audio file. */
export function siteAudioSrc(url) {
  if (!url || !SITE_AUDIO_PATTERN.test(url)) return null
  return url
}

/** Return an iframe `src` for on-site playback, or null when the URL is not embeddable. */
export function embedSrc(url, { autoPlay = false } = {}) {
  if (!url) return null
  return youtubeEmbedSrc(url, autoPlay) || vkEmbedSrc(url, autoPlay) || spotifyEmbedSrc(url)
}

/** Return whether the URL can be played on this site. */
export function canPlayOnSite(url) {
  return Boolean(siteAudioSrc(url) || embedSrc(url))
}

export function embedLayout(url) {
  if (siteAudioSrc(url) || (url && spotifyEmbedSrc(url))) return 'audio'
  return 'video'
}

/** Return whether the URL plays as an on-site video frame. */
export function playsVideoOnSite(url) {
  return canPlayOnSite(url) && embedLayout(url) === 'video'
}

/** Return whether the URL plays as on-site audio rather than a video frame. */
export function playsAudioOnSite(url) {
  return canPlayOnSite(url) && embedLayout(url) === 'audio'
}
