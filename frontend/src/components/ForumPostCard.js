import { useTranslation } from 'next-i18next'

import ForumAuthorAvatar from './ForumAuthorAvatar'
import { formatForumDate } from '../lib/forumDate'
import { forumAuthorBadgeKey, forumAuthorKind } from '../lib/forumAuthor'

const DEPTH_MARGIN = ['', 'ml-6 md:ml-10', 'ml-10 md:ml-16', 'ml-14 md:ml-24']

function depthClass(depth) {
  return DEPTH_MARGIN[Math.min(depth, DEPTH_MARGIN.length - 1)]
}

export default function ForumPostCard({
  post,
  depth,
  isOpener,
  locale,
  editingId,
  editContent,
  pending,
  canEdit,
  onStartEdit,
  onEditChange,
  onSaveEdit,
  onCancelEdit,
}) {
  const { t } = useTranslation('common')
  const kind = forumAuthorKind(post)
  const badgeKey = forumAuthorBadgeKey(kind)
  const authorLabel = post.author_name || t('forum.unknownAuthor')

  const cardClass = isOpener
    ? 'rounded-3xl border border-red-500/25 bg-gradient-to-b from-white/[0.06] to-black/20 p-5 md:p-6'
    : 'rounded-2xl border border-white/8 bg-black/20 p-4'

  return (
    <article className={`${depthClass(depth)} ${cardClass}`}>
      <div className="flex gap-3 md:gap-4">
        <ForumAuthorAvatar post={post} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <ForumAuthorName post={post} authorLabel={authorLabel} />
            {badgeKey ? (
              <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-red-200">
                {t(badgeKey)}
              </span>
            ) : null}
            {post.created_at ? (
              <time className="text-xs text-zinc-500" dateTime={post.created_at}>
                {formatForumDate(post.created_at, locale)}
              </time>
            ) : null}
          </div>
          {!isOpener && post.parent_author_name ? (
            <p className="mt-1 text-xs text-zinc-500">
              {t('forum.replyTo', { name: post.parent_author_name })}
            </p>
          ) : null}
          {isOpener ? (
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-red-200/80">
              {t('forum.threadOpener')}
            </p>
          ) : null}
          {editingId === post.id ? (
            <form className="mt-3 space-y-3" onSubmit={onSaveEdit}>
              <label className="sr-only" htmlFor={`edit-post-${post.id}`}>{t('forum.edit')}</label>
              <textarea
                id={`edit-post-${post.id}`}
                className="min-h-28 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white"
                value={editContent}
                onChange={onEditChange}
                required
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {t('forum.save')}
                </button>
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-200"
                >
                  {t('forum.cancel')}
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-200">{post.content}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-500">
            {post.source_url ? (
              <a
                href={post.source_url}
                className="underline decoration-white/20 underline-offset-4 hover:text-white"
                target="_blank"
                rel="noreferrer"
              >
                {t('forum.source')}
              </a>
            ) : null}
            {post.edited_at ? <span>{t('forum.edited')}</span> : null}
            {canEdit && editingId !== post.id ? (
              <button
                type="button"
                onClick={() => onStartEdit(post)}
                className="font-semibold text-zinc-300 underline decoration-white/20 underline-offset-4 hover:text-white"
              >
                {t('forum.edit')}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  )
}

function ForumAuthorName({ post, authorLabel }) {
  if (post.vk_user_id && post.vk_user_id > 0) {
    return (
      <a
        href={`https://vk.com/id${post.vk_user_id}`}
        className="text-sm font-semibold text-white underline decoration-white/10 underline-offset-4 hover:text-red-100"
        target="_blank"
        rel="noreferrer"
      >
        {authorLabel}
      </a>
    )
  }
  return <div className="text-sm font-semibold text-white">{authorLabel}</div>
}