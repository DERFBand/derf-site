import PageHead from '../../components/PageHead'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useMemo, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import ForumPostCard from '../../components/ForumPostCard'
import { useAuth } from '../../context/AuthContext'
import { useSiteSettings } from '../../context/SiteSettingsContext'
import { COMMUNITY_VK_ID } from '../../lib/forumAuthor'
import { buildForumPostTree, flattenForumPostTree } from '../../lib/forumPostTree'
import { createPost, editPost, fetchThread, fetchThreadPosts } from '../../lib/forumApi'
import { DEFAULT_LOCALE } from '../../lib/locale'
import { buildPageTitle } from '../../lib/pageTitle'

const EMPTY_POSTS = []

function isMissingThread(error) {
  return error?.response?.status === 404
}

function canEditPost(user, post) {
  if (!user || !post) return false
  if (post.author_id && post.author_id === user.id) return true
  return Boolean(user.is_superuser && post.vk_user_id === COMMUNITY_VK_ID)
}

export default function ForumThread({ thread: loadedThread = null, posts: loadedPosts = EMPTY_POSTS }) {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const { user } = useAuth()
  const [thread, setThread] = useState(loadedThread)
  const [posts, setPosts] = useState(loadedPosts)
  const [content, setContent] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editContent, setEditContent] = useState('')
  const [pending, setPending] = useState(false)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')
  const threadId = router.query.id
  const locale = i18n.language || router.locale || DEFAULT_LOCALE

  const renderedPosts = useMemo(
    () => flattenForumPostTree(buildForumPostTree(posts)),
    [posts],
  )

  useEffect(() => {
    if (!router.isReady || !threadId) return
    setMissing(false)
    setThread(loadedThread)
    setPosts(loadedPosts)
    if (loadedThread) return undefined
    let cancelled = false
    Promise.all([fetchThread(threadId), fetchThreadPosts(threadId)])
      .then(([threadData, postData]) => {
        if (cancelled) return
        setThread(threadData)
        setPosts(postData)
      })
      .catch((loadError) => {
        if (cancelled) return
        if (isMissingThread(loadError)) {
          setMissing(true)
          return
        }
        console.error(loadError)
      })
    return () => { cancelled = true }
  }, [router.isReady, threadId, loadedThread, loadedPosts])

  const submit = async (event) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const post = await createPost(threadId, content)
      setPosts((current) => [...current, post])
      setContent('')
    } catch (submitError) {
      if (isMissingThread(submitError)) {
        setMissing(true)
        return
      }
      setError(t('forum.replyFailed'))
    } finally {
      setPending(false)
    }
  }

  const startEdit = (post) => {
    setEditingId(post.id)
    setEditContent(post.content)
    setError('')
  }

  const saveEdit = async (event) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const updated = await editPost(editingId, editContent)
      setPosts((current) => current.map((post) => (post.id === updated.id ? updated : post)))
      setEditingId(null)
      setEditContent('')
    } catch {
      setError(t('forum.editFailed'))
    } finally {
      setPending(false)
    }
  }

  if (missing) {
    return (
      <>
        <PageHead
          title={buildPageTitle('404', siteName)}
          description={t('meta.pages.forum')}
          robots="noindex"
        />
        <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
          <h1 className="font-heading text-5xl text-white md:text-6xl">404</h1>
          <p className="mt-4 text-sm text-zinc-400">{t('empty.page')}</p>
        </section>
      </>
    )
  }

  const pageTitle = buildPageTitle(thread?.title || t('pages.forum'), siteName)

  return (
    <>
      <PageHead
        title={pageTitle}
        description={thread?.excerpt || t('meta.pages.forum')}
        path={thread ? `/forum/${thread.id}` : undefined}
        robots="noindex"
      />

      <section className="mx-auto max-w-4xl px-4 py-12 md:px-6">
        <Link href="/forum" className="text-sm font-semibold text-zinc-300 underline decoration-white/20 underline-offset-4 hover:text-white">
          {t('forum.back')}
        </Link>
        <h1 className="mt-4 font-heading text-5xl text-white md:text-6xl">{thread?.title || t('pages.forum')}</h1>
        {thread?.source_url ? (
          <p className="mt-3 text-sm text-zinc-400">
            <a
              href={thread.source_url}
              className="underline decoration-white/20 underline-offset-4 hover:text-white"
              target="_blank"
              rel="noreferrer"
            >
              {t('forum.source')}
            </a>
          </p>
        ) : null}

        <div className="mt-8 space-y-4">
          {renderedPosts.map(({ post, depth, isOpener }) => (
            <ForumPostCard
              key={post.id}
              post={post}
              depth={depth}
              isOpener={isOpener}
              locale={locale}
              editingId={editingId}
              editContent={editContent}
              pending={pending}
              canEdit={canEditPost(user, post)}
              onStartEdit={startEdit}
              onEditChange={(event) => setEditContent(event.target.value)}
              onSaveEdit={saveEdit}
              onCancelEdit={() => setEditingId(null)}
            />
          ))}
          {thread && !posts.length ? <p className="text-sm text-zinc-400">{t('empty.posts')}</p> : null}
        </div>

        {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

        {user ? (
          <form className="mt-8 space-y-3" onSubmit={submit}>
            <label className="block text-sm text-zinc-300" htmlFor="post-content">{t('forum.post')}</label>
            <textarea
              id="post-content"
              className="min-h-28 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              required
            />
            <button
              type="submit"
              disabled={pending}
              className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {t('forum.reply')}
            </button>
          </form>
        ) : (
          <p className="mt-8 text-sm text-zinc-400">
            {t('forum.signInToPost')}{' '}
            <Link href="/login" className="text-zinc-200 underline decoration-white/20 underline-offset-4">
              {t('nav.login')}
            </Link>
          </p>
        )}
      </section>
    </>
  )
}

export async function getServerSideProps({ params, locale }) {
  const threadId = params?.id
  if (!threadId || !/^\d+$/.test(String(threadId))) {
    return { notFound: true }
  }

  let thread = null
  let posts = []
  try {
    const [threadData, postData] = await Promise.all([
      fetchThread(threadId),
      fetchThreadPosts(threadId),
    ])
    thread = threadData
    posts = postData
  } catch (error) {
    if (isMissingThread(error)) {
      return { notFound: true }
    }
    // The page still loads when the API is unreachable; the client fetch then decides.
  }

  return {
    props: {
      thread,
      posts,
      ...(await serverSideTranslations(locale || DEFAULT_LOCALE, ['common'])),
    },
  }
}
