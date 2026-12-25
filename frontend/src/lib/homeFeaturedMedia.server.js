import { parseShowStart } from './showTime'

const HOME_FEATURED_GIG_LOOKBACK_DAYS = 120

const VK_VIDEO_ID = /(?:video|clip)(?:-?\d+)?_(\d+)/i
const VK_THUMB_ID = /vk-(\d+)\.jpg/i

function eventDayLabel(startAt) {
  const start = parseShowStart(startAt)
  return start ? start.toISOString().slice(0, 10) : null
}

function vkAssetId(value) {
  if (!value) return null
  const text = String(value)
  const match = text.match(VK_VIDEO_ID) || text.match(VK_THUMB_ID)
  return match ? match[1] : null
}

function mediaMatchesEvent(event, item) {
  const imageUrl = (event.image_url || '').trim()
  const sourceUrl = (event.source_url || '').trim()
  const day = eventDayLabel(event.start_at)
  const haystack = [item.title, item.alt_text, item.album_title, item.caption]
    .filter(Boolean)
    .join(' ')

  if (imageUrl) {
    if (item.url === imageUrl || item.thumbnail_url === imageUrl) return true
    const imageId = vkAssetId(imageUrl)
    if (imageId && imageId === item.source_id) return true
  }

  const sourceId = vkAssetId(sourceUrl)
  const itemId = item.source_id || vkAssetId(item.url || '')
  if (sourceId && itemId === sourceId) return true

  if (day && haystack.includes(day)) return true
  return false
}

function pastEventsNewestFirst(events, now = new Date()) {
  const ordered = [...events].sort((a, b) => String(b.start_at || '').localeCompare(String(a.start_at || '')))
  const recent = []
  for (const event of ordered) {
    if (event.is_cancelled) continue
    const start = parseShowStart(event.start_at)
    if (!start || start >= now) continue
    const ageDays = (now.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)
    if (ageDays > HOME_FEATURED_GIG_LOOKBACK_DAYS) continue
    if (!event.image_url && !event.source_url) continue
    recent.push(event)
  }
  return recent
}

function rankEventMedia(event, matches) {
  const imageUrl = (event.image_url || '').trim()
  const preferredId = vkAssetId(imageUrl)

  return [...matches].sort((left, right) => {
    const score = (item) => {
      let hit = 0
      if (imageUrl && item.thumbnail_url === imageUrl) hit += 1
      if (imageUrl && item.url === imageUrl) hit += 1
      if (preferredId && item.source_id === preferredId) hit += 1
      return hit
    }
    const diff = score(right) - score(left)
    if (diff !== 0) return diff
    const videoRank = (item) => (item.media_type === 'video' ? 0 : 1)
    const vr = videoRank(left) - videoRank(right)
    if (vr !== 0) return vr
    return String(left.title || '').localeCompare(String(right.title || ''))
  })
}

/** Same rules as backend `select_home_featured_media` for SSG seed fallback. */
export function selectHomeFeaturedMedia(events, mediaItems, { now = new Date(), limit = 6 } = {}) {
  for (const event of pastEventsNewestFirst(events, now)) {
    const matches = mediaItems.filter((item) => mediaMatchesEvent(event, item))
    if (matches.length) {
      return rankEventMedia(event, matches).slice(0, limit)
    }
  }
  return mediaItems.filter((item) => item.is_featured).slice(0, limit)
}