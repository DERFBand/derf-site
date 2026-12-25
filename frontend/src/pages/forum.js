import PageHead from '../components/PageHead'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import ForumAuthorAvatar from '../components/ForumAuthorAvatar'
import { useAuth } from '../context/AuthContext'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { formatForumDate } from '../lib/forumDate'
import { forumAuthorBadgeKey, forumAuthorKind } from '../lib/forumAuthor'
import { createThread, fetchThreads } from '../lib/forumApi'
import { DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'
import { usePrerenderReady } from '../lib/usePrerenderReady'

export default function Forum() {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const { user } = useAuth()
  const [threads, setThreads] = useState([])
  const [threadsLoaded, setThreadsLoaded] = useState(false)
  const [title, setTitle] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const locale = i18n.language || router.locale || DEFAULT_LOCALE

  useEffect(() => {
    fetchThreads()
      .then((data) => setThreads(data))
      .catch((loadError) => console.error(loadError))
      .finally(() => setThreadsLoaded(true))
  }, [])

  usePrerenderReady(threadsLoaded)

  const submit = async (event) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const thread = await createThread(title)
      setTitle('')
      await router.push(`/forum/${thread.id}`)
    } catch {
      setError(t('forum.createFailed'))
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <PageHead
        title={buildPageTitle(t('pages.forum'), siteName)}
        description={t('meta.pages.forum')}
        robots="noindex"
      />

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="text-xs text-zinc-500">{t('sections.forum')}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('pages.forum')}</h1>

        {user ? (
          <form className="mt-8 flex flex-col gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-6 md:flex-row" onSubmit={submit}>
            <label className="sr-only" htmlFor="thread-title">{t('forum.title')}</label>
            <input
              id="thread-title"
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('forum.title')}
              required
            />
            <button
              type="submit"
              disabled={pending}
              className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {t('actions.createThread')}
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
        {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

        <h2 className="mt-10 text-2xl font-semibold text-white">{t('sections.threads')}</h2>
        <div className="mt-5 space-y-4">
          {threads.map((thread) => (
            <ThreadCard key={thread.id} thread={thread} locale={locale} t={t} />
          ))}
          {!threads.length ? <p className="text-sm text-zinc-400">{t('empty.threads')}</p> : null}
        </div>
      </section>
    </>
  )
}

function ThreadCard({ thread, locale, t }) {
  const starterPost = {
    author_name: thread.starter_author_name,
    vk_user_id: thread.starter_vk_user_id,
    author_id: thread.starter_author_id,
  }
  const kind = forumAuthorKind(starterPost)
  const badgeKey = forumAuthorBadgeKey(kind)
  const authorName = thread.starter_author_name || t('forum.unknownAuthor')
  const activityAt = thread.last_activity_at || thread.created_at

  return (
    <Link
      href={`/forum/${thread.id}`}
      className="block rounded-2xl border border-white/8 bg-black/20 p-4 transition hover:border-red-500/25 hover:bg-white/[0.04] md:p-5"
    >
      <div className="flex gap-3 md:gap-4">
        <ForumAuthorAvatar post={starterPost} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <div className="text-base font-semibold text-white md:text-lg">{thread.title}</div>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-400">
            <span className="text-zinc-300">{t('forum.startedBy', { name: authorName })}</span>
            {badgeKey ? (
              <span className="rounded-full border border-red-500/25 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-200">
                {t(badgeKey)}
              </span>
            ) : null}
          </div>
          {thread.excerpt ? (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-400">{thread.excerpt}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
            <span>{t('forum.replyCount', { count: thread.reply_count ?? 0 })}</span>
            {activityAt ? (
              <span>
                {t('forum.lastActivity')}{' '}
                <time dateTime={activityAt}>{formatForumDate(activityAt, locale)}</time>
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  )
}

export async function getStaticProps({ locale }) {
  return {
    props: {
      ...(await serverSideTranslations(locale || DEFAULT_LOCALE, ['common'])),
    },
  }
}
