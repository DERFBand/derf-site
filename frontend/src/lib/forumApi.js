import { api } from './api'

export function fetchThreads() {
  return api.get('/api/v1/forum/threads').then((response) => response.data || [])
}

export function fetchThread(threadId) {
  return api.get(`/api/v1/forum/threads/${threadId}`).then((response) => response.data)
}

export function fetchThreadPosts(threadId) {
  return api.get(`/api/v1/forum/threads/${threadId}/posts`).then((response) => response.data || [])
}

export function createThread(title) {
  return api.post('/api/v1/forum/threads', { title }).then((response) => response.data)
}

export function createPost(threadId, content) {
  return api.post(`/api/v1/forum/threads/${threadId}/posts`, { content }).then((response) => response.data)
}

export function editPost(postId, content) {
  return api.post(`/api/v1/forum/posts/${postId}/edit`, { content }).then((response) => response.data)
}

export function fetchVkLoginStatus() {
  return api.get('/api/v1/auth/vk/status').then((response) => response.data)
}
