/**
 * Pick the chat page status line from load and websocket state.
 */
export function chatStatusKey({ historyFailed, liveConnected, liveConnecting, hasLiveToken }) {
  if (historyFailed) {
    return 'chat.loadFailed'
  }
  if (liveConnected) {
    return 'chat.connected'
  }
  if (hasLiveToken && liveConnecting) {
    return 'chat.reconnecting'
  }
  return 'chat.refreshing'
}