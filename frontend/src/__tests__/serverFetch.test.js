import { API_BASE_URL } from '../lib/api'
import { fetchEventsOnServer, fetchSiteLinksOnServer } from '../lib/serverFetch'

describe('server fetch', () => {
  const originalFetch = global.fetch

  afterEach(() => {
    global.fetch = originalFetch
    jest.restoreAllMocks()
  })

  it('reads site links for JSON-LD sameAs', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ id: 1, url: 'https://vk.com/derfmusic' }],
    })

    await expect(fetchSiteLinksOnServer()).resolves.toEqual([
      { id: 1, url: 'https://vk.com/derfmusic' },
    ])
    expect(global.fetch).toHaveBeenCalledWith(`${API_BASE_URL}/api/v1/content/links`)
  })

  it('returns an empty list when the concert request fails', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('down'))

    await expect(fetchEventsOnServer('en')).resolves.toEqual([])
  })
})