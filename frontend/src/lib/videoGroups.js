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

const VENUES = [
  ['jam fest', 'Jam Fest'],
  ['jamfest', 'Jam Fest'],
  ['underground', 'Underground'],
  ['страсть', 'Страсть Фест'],
  ['premiere concert', 'Premiere Concert'],
  ['fish fabrique', 'Fish Fabrique'],
  ['money honey', 'Money Honey'],
  ['гаражсарай', 'ГаражСарай'],
  ['гараж-сарай', 'ГаражСарай'],
  ['garagesaray', 'ГаражСарай'],
  ['ионотека', 'Ионотека'],
]

function fold(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ё/g, 'е')
}

function videoText(item) {
  return `${item?.title || ''} ${item?.caption || ''} ${item?.alt_text || ''}`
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

function venueLabel(text) {
  for (const [needle, label] of VENUES) {
    if (hasFolded(text, needle)) return label
  }
  return ''
}

export function videoConcert(item) {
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
  const venue = venueLabel(text)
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
  if (venue) {
    return {
      key: `concert:none:${venue}`,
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
    label: item?.title || '',
  }
}

export function videoGroup(item, mode) {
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
  return videoConcert(item)
}

function concertVenue(items) {
  for (const [needle, label] of VENUES) {
    if (items.some((item) => hasFolded(videoText(item), needle))) return label
  }
  return ''
}

export function groupVideos(items = [], mode = 'concert') {
  const groups = []
  const index = new Map()
  for (const item of items) {
    const group = videoGroup(item, mode)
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
    const venue = concertVenue(group.items)
    group.venue = venue
    group.label = [group.date, venue].filter(Boolean).join(' · ') || group.label
  }
  return groups
}
