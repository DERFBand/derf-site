/** Normalise catalogue admin datetimes for <input type="datetime-local" />. */

export function toDatetimeLocalValue(iso) {
  if (!iso) return ''
  const text = String(iso)
  if (text.length >= 16 && text[10] === 'T') {
    return text.slice(0, 16)
  }
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function datetimeLocalToIso(local) {
  if (!local) return null
  if (local.length === 16) return `${local}:00`
  return local
}

export function emptyObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

export function cloneFormValue(value) {
  return JSON.parse(JSON.stringify(value ?? {}))
}