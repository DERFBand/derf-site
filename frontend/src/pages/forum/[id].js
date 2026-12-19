import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import { useAuth } from '../../context/AuthContext'
import { useSiteSettings } from '../../context/SiteSettingsContext'
import { API_BASE_URL } from '../../lib/api'
import { createPost, fetchThread, fetchThreadPosts } from '../../lib/forumApi'
import { buildPageTitle } from '../../lib/pageTitle'

function formatDate(value, locale) {
  if (!value) return ''
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function isMissingThread(error) {
  return error?.response?.status === 404
}

export default function ForumThread() {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const { user } = useAuth()
  const [thread, setThread] = useState(null)
  const [posts, setPosts] = useState([])
  const [content, setContent] = useState('')
  const [pending, setPending] = useState(false)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')
  const threadId = router.query.id
  const locale = i18n.language || router.locale || 'en'

  useEffect(() => {
    if (!router.isReady || !threadId) return
    let cancelled = false
    setMissing(false)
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
  }, [router.isReady, threadId])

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

  if (missing) {
    return (
      <>
        <Head>
          <title>{buildPageTitle('404', siteName)}</title>
        </Head>
        <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
          <h1 className="font-heading text-5xl text-white md:text-6xl">404</h1>
          <p className="mt-4 text-sm text-zinc-400">{t('empty.page')}</p>
        </section>
      </>
    )
  }

  return (
    <>
      <Head>
        <title>{buildPageTitle(thread?.title || t('pages.forum'), siteName)}</title>
      </Head>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <Link href="/forum" className="text-sm font-semibold text-zinc-300 underline decoration-white/20 underline-offset-4 hover:text-white">
          {t('forum.back')}
        </Link>
        <h1 className="mt-4 font-heading text-5xl text-white md:text-6xl">{thread?.title || t('pages.forum')}</h1>

        <div className="mt-8 space-y-3">
          {posts.map((post) => (
            <article key={post.id} className="rounded-2xl border border-white/8 bg-black/20 p-4">
              <p className="text-sm leading-6 text-zinc-200">{post.content}</p>
              {post.created_at ? (
                <div className="mt-2 text-xs uppercase tracking-[0.22em] text-zinc-500">
                  {formatDate(post.created_at, locale)}
                </div>
              ) : null}
            </article>
          ))}
          {thread && !posts.length ? <p className="text-sm text-zinc-400">{t('empty.posts')}</p> : null}
        </div>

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
            {error ? <p className="text-sm text-red-300">{error}</p> : null}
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

  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/forum/threads/${threadId}`)
    if (response.status === 404) {
      return { notFound: true }
    }
  } catch {
    // The page still loads when the API is unreachable; the client fetch then decides.
  }

  return {
    props: {
      ...(await serverSideTranslations(locale || 'en', ['common'])),
    },
  }
}
