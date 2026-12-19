import { chatStatusKey } from '../lib/chatStatus'

describe('chatStatusKey', () => {
  it('prefers the load error over connection state', () => {
    expect(chatStatusKey({
      historyFailed: true,
      liveConnected: true,
      liveConnecting: false,
      hasLiveToken: true,
    })).toBe('chat.loadFailed')
  })

  it('shows connected when the websocket is open', () => {
    expect(chatStatusKey({
      historyFailed: false,
      liveConnected: true,
      liveConnecting: false,
      hasLiveToken: true,
    })).toBe('chat.connected')
  })

  it('shows reconnecting only while a signed-in socket is opening', () => {
    expect(chatStatusKey({
      historyFailed: false,
      liveConnected: false,
      liveConnecting: true,
      hasLiveToken: true,
    })).toBe('chat.reconnecting')
  })

  it('shows refreshing for guests and for HTTP fallback', () => {
    expect(chatStatusKey({
      historyFailed: false,
      liveConnected: false,
      liveConnecting: false,
      hasLiveToken: false,
    })).toBe('chat.refreshing')
    expect(chatStatusKey({
      historyFailed: false,
      liveConnected: false,
      liveConnecting: false,
      hasLiveToken: true,
    })).toBe('chat.refreshing')
  })
})