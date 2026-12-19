/**
 * Build a concise meta description for a concert detail page from catalogue fields.
 */

const META_DESCRIPTION_MAX = 320

export function buildShowMetaDescription(event) {
  if (!event) return ''

  const segments = []
  if (event.title) {
    segments.push(event.title.trim())
  }

  const place = [event.venue, event.city].filter(Boolean).join(' · ')
  if (place) {
    segments.push(place)
  }

  let text = segments.join(' — ')
  const body = event.description?.trim()
  if (body) {
    text = text ? `${text}. ${body}` : body
  }

  if (text.length <= META_DESCRIPTION_MAX) {
    return text
  }

  return `${text.slice(0, META_DESCRIPTION_MAX - 1).trimEnd()}…`
}