import { COMMUNITY_VK_ID, forumAuthorBadgeKey, forumAuthorInitials, forumAuthorKind } from '../lib/forumAuthor'

describe('forumAuthor', () => {
  it('classifies community, member, and guest authors', () => {
    expect(forumAuthorKind({ vk_user_id: COMMUNITY_VK_ID, author_id: null })).toBe('community')
    expect(forumAuthorKind({ vk_user_id: 123, author_id: 4 })).toBe('member')
    expect(forumAuthorKind({ vk_user_id: 123, author_id: null })).toBe('guest')
  })

  it('builds initials and badges', () => {
    expect(forumAuthorInitials('Alexey Dobrov')).toBe('AD')
    expect(forumAuthorBadgeKey('community')).toBe('forum.bandAccount')
    expect(forumAuthorBadgeKey('guest')).toBeNull()
  })
})