import { api, clearToken, clientApiBaseUrl, getStoredToken, storeToken } from '../lib/api'

describe('token storage helpers', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('stores and reads token', () => {
    storeToken('abc')
    expect(getStoredToken()).toBe('abc')
  })

  it('clears token', () => {
    storeToken('abc')
    clearToken()
    expect(getStoredToken()).toBeNull()
  })
})

describe('browser API origin', () => {
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL

  afterEach(() => {
    if (originalApiUrl === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL
    } else {
      process.env.NEXT_PUBLIC_API_URL = originalApiUrl
    }
  })

  it('calls the API on the same origin when it matches the configured public URL', async () => {
    process.env.NEXT_PUBLIC_API_URL = window.location.origin
    expect(clientApiBaseUrl()).toBe(window.location.origin)
    let requestBaseUrl = ''
    const previousAdapter = api.defaults.adapter
    api.defaults.adapter = async (config) => {
      requestBaseUrl = config.baseURL
      return {
        data: { username: 'alex' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }
    try {
      await api.get('/api/v1/auth/me')
    } finally {
      api.defaults.adapter = previousAdapter
    }
    expect(requestBaseUrl).toBe(window.location.origin)
  })

  it('uses the configured API host during Playwright prerender on local Next', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://derfband.com'
    const previous = window.location
    delete window.location
    window.location = { origin: 'http://127.0.0.1:3000' }
    try {
      expect(clientApiBaseUrl()).toBe('https://derfband.com')
    } finally {
      window.location = previous
    }
  })
})
