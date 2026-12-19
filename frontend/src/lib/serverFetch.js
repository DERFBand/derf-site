import { API_BASE_URL } from './api'

async function readJson(response) {
  if (!response.ok) return null
  return response.json()
}

/** Fetch site profile links during server rendering for JSON-LD sameAs. */
export async function fetchSiteLinksOnServer() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/content/links`)
    const data = await readJson(response)
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

/** Fetch concert rows during server rendering for shows-page JSON-LD. */
export async function fetchEventsOnServer(lang) {
  try {
    const params = lang ? `?lang=${encodeURIComponent(lang)}` : ''
    const response = await fetch(`${API_BASE_URL}/api/v1/events${params}`)
    const data = await readJson(response)
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}