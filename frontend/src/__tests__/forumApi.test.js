jest.mock('../lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
  },
}))

import { api } from '../lib/api'
import { createPost, createThread, editPost, fetchThread, fetchThreadPosts, fetchThreads, fetchVkLoginStatus } from '../lib/forumApi'

describe('forumApi', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('lists threads and falls back to an empty list', async () => {
    api.get.mockResolvedValueOnce({ data: [{ id: 1, title: 'General' }] })
    await expect(fetchThreads()).resolves.toEqual([{ id: 1, title: 'General' }])
    api.get.mockResolvedValueOnce({ data: null })
    await expect(fetchThreads()).resolves.toEqual([])
  })

  it('loads one thread and its posts', async () => {
    api.get.mockResolvedValueOnce({ data: { id: 4, title: 'Tour' } })
    await expect(fetchThread(4)).resolves.toEqual({ id: 4, title: 'Tour' })
    expect(api.get).toHaveBeenCalledWith('/api/v1/forum/threads/4')

    api.get.mockResolvedValueOnce({ data: [{ id: 9, content: 'Hello' }] })
    await expect(fetchThreadPosts(4)).resolves.toEqual([{ id: 9, content: 'Hello' }])
    expect(api.get).toHaveBeenCalledWith('/api/v1/forum/threads/4/posts')
  })

  it('creates a thread and a post', async () => {
    api.post.mockResolvedValueOnce({ data: { id: 2, title: 'New' } })
    await expect(createThread('New')).resolves.toEqual({ id: 2, title: 'New' })
    expect(api.post).toHaveBeenCalledWith('/api/v1/forum/threads', { title: 'New' })

    api.post.mockResolvedValueOnce({ data: { id: 3, content: 'Reply' } })
    await expect(createPost(2, 'Reply')).resolves.toEqual({ id: 3, content: 'Reply' })
    expect(api.post).toHaveBeenCalledWith('/api/v1/forum/threads/2/posts', { content: 'Reply' })
  })

  it('edits a post and reads VK login status', async () => {
    api.post.mockResolvedValueOnce({ data: { id: 3, content: 'Edited' } })
    await expect(editPost(3, 'Edited')).resolves.toEqual({ id: 3, content: 'Edited' })
    expect(api.post).toHaveBeenCalledWith('/api/v1/forum/posts/3/edit', { content: 'Edited' })

    api.get.mockResolvedValueOnce({ data: { configured: false } })
    await expect(fetchVkLoginStatus()).resolves.toEqual({ configured: false })
    expect(api.get).toHaveBeenCalledWith('/api/v1/auth/vk/status')
  })
})
