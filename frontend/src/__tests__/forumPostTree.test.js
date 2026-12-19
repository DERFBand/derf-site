import { buildForumPostTree, flattenForumPostTree } from '../lib/forumPostTree'

describe('forumPostTree', () => {
  it('nests replies and marks the opening post', () => {
    const posts = [
      { id: 1, parent_id: null, content: 'open' },
      { id: 2, parent_id: 1, content: 'reply' },
      { id: 3, parent_id: null, content: 'side' },
    ]
    const flat = flattenForumPostTree(buildForumPostTree(posts))
    expect(flat.map((item) => item.post.id)).toEqual([1, 2, 3])
    expect(flat[0].isOpener).toBe(true)
    expect(flat[1].depth).toBe(1)
    expect(flat[2].isOpener).toBe(false)
  })
})