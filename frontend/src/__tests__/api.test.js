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
  it('calls the API on the same origin as the page', async () => {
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
    expect(requestBaseUrl).not.toContain('derfband.com')
  })
})
