const YOUTUBE_PATTERNS = [
  /(?:youtube\.com\/watch\?[^#]*v=|youtube\.com\/embed\/|youtu\.be\/)([\w-]{11})/i,
  /youtube\.com\/shorts\/([\w-]{11})/i,
]

const VK_VIDEO_PATTERN = /(?:vkvideo\.ru|vk\.com)\/video(-?\d+)_(\d+)/i

const SPOTIFY_EMBED_PATTERN = /open\.spotify\.com\/embed\//i

function youtubeEmbedSrc(url) {
  for (const pattern of YOUTUBE_PATTERNS) {
    const match = url.match(pattern)
    if (match) return `https://www.youtube.com/embed/${match[1]}`
  }
  return null
}

function vkEmbedSrc(url) {
  const match = url.match(VK_VIDEO_PATTERN)
  if (!match) return null
  const owner = match[1].startsWith('-') ? match[1] : `-${match[1]}`
  return `https://vk.com/video_ext.php?oid=${owner}&id=${match[2]}&hd=2`
}

function spotifyEmbedSrc(url) {
  if (!url || !url.includes('open.spotify.com')) return null
  if (SPOTIFY_EMBED_PATTERN.test(url)) return url
  const match = url.match(/open\.spotify\.com\/(album|track|playlist|episode)\/([A-Za-z0-9]+)/)
  if (!match) return null
  return `https://open.spotify.com/embed/${match[1]}/${match[2]}`
}

/** Return an iframe `src` for on-site playback, or null when the URL is not embeddable. */
export function embedSrc(url) {
  if (!url) return null
  return youtubeEmbedSrc(url) || vkEmbedSrc(url) || spotifyEmbedSrc(url)
}

export function embedLayout(url) {
  if (url && spotifyEmbedSrc(url)) return 'audio'
  return 'video'
}