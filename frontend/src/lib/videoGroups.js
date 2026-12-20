import { mediaDate } from './mediaOrder'

const SONGS = [
  ['vollständig', 'Vollständig'],
  ['vollstaendig', 'Vollständig'],
  ['existential misery', 'Existential Misery'],
  ["over'n'over", "Over'n'Over"],
  ['over & over', "Over'n'Over"],
  ['save your life', 'Save Your Life'],
  ['time of requital', 'Time of Requital'],
  ['das licht', 'Das Licht'],
  ['the flood', 'The Flood'],
  ['schmerz', 'Schmerz'],
  ['hideout', 'Hideout'],
  ['memory', 'Memory'],
  ['ловец', 'Ловец'],
  ['вампир', 'Вампир'],
]

function venueNames(published, translations = {}) {
  return { en: published, ru: published, de: published, fr: published, ...translations }
}

const VENUES = [
  ['jam fest', venueNames('Jam Fest')],
  ['jamfest', venueNames('Jam Fest')],
  ['underground', venueNames('Underground')],
  ['страсть', venueNames('Страсть Фест')],
  ['premiere concert', venueNames('Premiere Concert', {
    ru: 'Премьерный концерт',
    de: 'Premierenkonzert',
    fr: 'Concert inaugural',
  })],
  ['fish fabrique', venueNames('Fish Fabrique')],
  ['money honey', venueNames('Money Honey')],
  ['гаражсарай', venueNames('ГаражСарай')],
  ['гараж-сарай', venueNames('ГаражСарай')],
  ['garagesaray', venueNames('ГаражСарай')],
  ['ионотека', venueNames('Ионотека')],
]

function fold(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ё/g, 'е')
}

function videoText(item) {
  return `${item?.album_title || item?.title || ''} ${item?.caption || ''} ${item?.alt_text || ''}`
}

function hasFolded(text, needle) {
  return fold(text).includes(fold(needle))
}

export function videoSong(item) {
  const text = videoText(item)
  for (const [needle, label] of SONGS) {
    if (hasFolded(text, needle)) return { key: `song:${label}`, label }
  }
  if (/(^|[^a-zа-я])you([^a-zа-я]|$)/.test(fold(text))) {
    return { key: 'song:You', label: 'You' }
  }
  return { key: 'song:other', label: '' }
}

function matchVenue(text) {
  for (const [needle, names] of VENUES) {
    if (hasFolded(text, needle)) return names
  }
  return null
}

function venueLabel(names, lang) {
  if (!names) return ''
  return names[lang] || names.en
}

export function videoConcert(item, lang = 'en') {
  const text = videoText(item)
  const date = mediaDate(item)
  if (hasFolded(text, 'репетиц')) {
    return {
      key: `rehearsal:${date || 'none'}`,
      kind: 'rehearsal',
      date,
      venue: '',
      song: videoSong(item).label,
      label: date || '',
    }
  }
  if (hasFolded(text, 'трейлер') || hasFolded(text, 'треилер')) {
    const song = videoSong(item)
    return {
      key: `trailer:${song.label || item?.source_id || 'video'}`,
      kind: 'trailer',
      date,
      venue: '',
      song: song.label,
      label: song.label,
    }
  }
  const names = matchVenue(text)
  const venue = venueLabel(names, lang)
  if (date) {
    return {
      key: `concert:${date}`,
      kind: 'concert',
      date,
      venue,
      song: '',
      label: venue ? `${date} · ${venue}` : date,
    }
  }
  if (names) {
    return {
      key: `concert:none:${names.en}`,
      kind: 'concert',
      date: '',
      venue,
      song: '',
      label: venue,
    }
  }
  return {
    key: `concert:other:${item?.source_id || item?.id || 'video'}`,
    kind: 'other',
    date: '',
    venue: '',
    song: '',
    label: item?.title || item?.album_title || '',
  }
}

export function videoGroup(item, mode, lang = 'en') {
  if (mode === 'song') {
    const song = videoSong(item)
    return {
      ...song,
      kind: song.label ? 'song' : 'other',
      date: mediaDate(item) || '',
      venue: '',
      song: song.label,
    }
  }
  return videoConcert(item, lang)
}

function concertVenue(items, lang) {
  for (const [needle, names] of VENUES) {
    if (items.some((item) => hasFolded(videoText(item), needle))) {
      return venueLabel(names, lang)
    }
  }
  return ''
}

export function groupVideos(items = [], mode = 'concert', lang = 'en') {
  const groups = []
  const index = new Map()
  for (const item of items) {
    const group = videoGroup(item, mode, lang)
    const existing = index.get(group.key)
    if (existing) {
      existing.items.push(item)
      continue
    }
    const next = { ...group, items: [item] }
    index.set(group.key, next)
    groups.push(next)
  }
  for (const group of groups) {
    if (group.kind !== 'concert') continue
    const venue = concertVenue(group.items, lang)
    group.venue = venue
    group.label = [group.date, venue].filter(Boolean).join(' · ') || group.label
  }
  return groups
}
