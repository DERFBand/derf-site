import axios from 'axios'

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export function clientApiBaseUrl() {
  const configured = (process.env.NEXT_PUBLIC_API_URL || API_BASE_URL).replace(/\/$/, '')
  if (typeof window === 'undefined') {
    return configured
  }
  const origin = window.location?.origin?.replace(/\/$/, '') || ''
  if (!origin) {
    return configured
  }
  // Playwright prerender loads Next on 127.0.0.1:3000 without an /api proxy; use the configured API host.
  if (configured && origin !== configured) {
    return configured
  }
  return origin
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  withCredentials: false,
  adapter: 'fetch',
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
    'Content-Type': 'application/json',
  }
})

function getToken() {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem('derf_access_token')
}

api.interceptors.request.use((config) => {
  config.baseURL = clientApiBaseUrl()
  const token = getToken()
  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export function storeToken(token) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem('derf_access_token', token)
  }
}

export function clearToken() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem('derf_access_token')
  }
}

export function getStoredToken() {
  return getToken()
}
