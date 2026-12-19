jest.mock('../lib/api', () => ({
  API_BASE_URL: 'http://localhost:8000',
  api: {
    get: jest.fn(),
  },
}))

import { api } from '../lib/api'
import { LIVE_CHAT_ROOM, chatSocketUrl, fetchChatMessages } from '../lib/chatApi'

describe('chatApi', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('loads room history', async () => {
    api.get.mockResolvedValueOnce({ data: [{ id: 1, content: 'hello' }] })
    await expect(fetchChatMessages(LIVE_CHAT_ROOM)).resolves.toEqual([{ id: 1, content: 'hello' }])
    expect(api.get).toHaveBeenCalledWith('/api/v1/chat/messages/live')
  })

  it('builds a websocket URL from the API origin', () => {
    expect(chatSocketUrl('live')).toBe('ws://localhost:8000/api/v1/ws/live')
  })
})
