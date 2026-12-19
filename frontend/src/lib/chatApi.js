import { API_BASE_URL, api } from './api'

export const LIVE_CHAT_ROOM = 'live'

export function fetchChatMessages(room) {
  return api.get(`/api/v1/chat/messages/${encodeURIComponent(room)}`).then((response) => response.data || [])
}

export function sendChatMessage(room, content) {
  return api.post(`/api/v1/chat/messages/${encodeURIComponent(room)}`, { content }).then((response) => response.data)
}

export function chatSocketUrl(room, token) {
  const socketUrl = new URL(`/api/v1/ws/${encodeURIComponent(room)}`, API_BASE_URL)
  socketUrl.protocol = socketUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  if (token) socketUrl.searchParams.set('token', token)
  return socketUrl.toString()
}
