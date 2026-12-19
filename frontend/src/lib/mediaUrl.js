import { API_BASE_URL } from './api'

export function mediaSrc(url) {
  if (!url) return url
  if (url.startsWith('/media/')) return `${API_BASE_URL}${url}`
  return url
}

export function galleryImageSrc(item) {
  if (!item) return null
  if (item.thumbnail_url) return mediaSrc(item.thumbnail_url)
  if (item.media_type === 'video' || item.media_type === 'audio') return null
  return mediaSrc(item.url)
}

export function galleryHref(item) {
  if (!item?.url) return '#'
  if (item.media_type === 'video' || item.media_type === 'audio') return item.url
  return mediaSrc(item.url)
}
