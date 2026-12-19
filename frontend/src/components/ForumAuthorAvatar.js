import { forumAuthorInitials, forumAuthorKind } from '../lib/forumAuthor'

const KIND_RING = {
  community: 'ring-2 ring-red-500/70',
  member: 'ring-2 ring-rose-400/60',
  guest: 'ring-1 ring-white/15',
}

export default function ForumAuthorAvatar({ post, className = 'h-11 w-11' }) {
  const kind = forumAuthorKind(post)
  const ring = KIND_RING[kind]
  const size = `${className} shrink-0 rounded-full`

  if (kind === 'community') {
    return (
      <img
        src="/assets/logo.png"
        alt=""
        className={`object-cover ${ring} ${size}`}
      />
    )
  }

  const initials = forumAuthorInitials(post.author_name)

  const avatar = (
    <span
      className={`flex items-center justify-center bg-white/10 text-xs font-semibold uppercase tracking-wide text-white ${ring} ${size}`}
    >
      {initials}
    </span>
  )

  if (post.vk_user_id > 0) {
    return (
      <a
        href={`https://vk.com/id${post.vk_user_id}`}
        target="_blank"
        rel="noreferrer"
      >
        {avatar}
      </a>
    )
  }

  return avatar
}