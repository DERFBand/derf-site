const SHOW_OFFSET = '+03:00'
const HAS_TIMEZONE = /[zZ]|[+-]\d{2}:\d{2}$/

export function parseShowStart(value) {
  if (!value) return null
  const raw = String(value)
  const date = new Date(HAS_TIMEZONE.test(raw) ? raw : `${raw}${SHOW_OFFSET}`)
  return Number.isNaN(date.getTime()) ? null : date
}

export function isUpcomingShow(startAt, now = new Date()) {
  const start = parseShowStart(startAt)
  return Boolean(start && start >= now)
}

export function offersShowTickets(event, now = new Date()) {
  return Boolean(event.ticket_url) && isUpcomingShow(event.start_at, now)
}

export function formatShowDate(value, locale, options) {
  const date = parseShowStart(value)
  if (!date) return ''
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'Europe/Moscow',
    ...options,
  }).format(date)
}
