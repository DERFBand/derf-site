/**
 * Build a concise meta description for a catalogue detail page.
 */

const META_DESCRIPTION_MAX = 320

function clipMetaDescription(text) {
  if (text.length <= META_DESCRIPTION_MAX) {
    return text
  }
  return `${text.slice(0, META_DESCRIPTION_MAX - 1).trimEnd()}…`
}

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

  return clipMetaDescription(text)
}

export function buildSongMetaDescription(song, labels = {}) {
  if (!song) return ''

  const segments = []
  if (song.title) {
    segments.push(song.title.trim())
  }

  const facts = [labels.language, labels.author, song.year_label].filter(Boolean).join(' · ')
  if (facts) {
    segments.push(facts)
  }

  let text = segments.join(' — ')
  if (song.is_live && labels.liveLabel) {
    text = text ? `${text}. ${labels.liveLabel}` : labels.liveLabel
  }
  if (song.duration && labels.durationLabel) {
    const duration = `${labels.durationLabel}: ${song.duration}`
    text = text ? `${text}. ${duration}` : duration
  }
  const credit = song.recording_credit?.trim()
  if (credit) {
    text = text ? `${text}. ${credit}` : credit
  }

  return clipMetaDescription(text)
}
