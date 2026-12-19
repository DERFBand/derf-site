import { mediaSrc } from './mediaUrl'

export const HERO_PHOTO_URL = '/assets/bg-hero.jpg'
export const HERO_CARD_PHOTO_URL = '/assets/gallery/photos/457239530.jpg'

const PLACEHOLDER_URL = '/assets/logo-placeholder.svg'

function isPlaceholder(item) {
  return item?.url === PLACEHOLDER_URL || item?.thumbnail_url === PLACEHOLDER_URL
}

export function heroPhotoUrl(items = []) {
  const photo = items.find((item) => item.media_type === 'photo' && !isPlaceholder(item))
  const url = photo?.thumbnail_url || photo?.url
  if (!url || url === PLACEHOLDER_URL) return HERO_PHOTO_URL
  return mediaSrc(url)
}
