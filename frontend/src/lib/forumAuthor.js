export const COMMUNITY_VK_ID = -211531138

export function forumAuthorKind({ vk_user_id: vkUserId, author_id: authorId }) {
  if (vkUserId === COMMUNITY_VK_ID) return 'community'
  if (authorId) return 'member'
  return 'guest'
}

export function forumAuthorInitials(name) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function forumAuthorBadgeKey(kind) {
  if (kind === 'community') return 'forum.bandAccount'
  if (kind === 'member') return 'forum.bandMember'
  return null
}