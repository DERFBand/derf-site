import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import { useAuth } from '../context/AuthContext'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { createThread, fetchThreads } from '../lib/forumApi'
import { buildPageTitle } from '../lib/pageTitle'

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

export default function Forum() {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const { user } = useAuth()
  const [threads, setThreads] = useState([])
  const [title, setTitle] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const locale = i18n.language || router.locale || 'en'

  useEffect(() => {
    fetchThreads()
      .then((data) => setThreads(data))
      .catch((loadError) => console.error(loadError))
  }, [])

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
      <Head>
        <title>{buildPageTitle(t('pages.forum'), siteName)}</title>
      </Head>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="text-xs uppercase tracking-[0.24em] text-zinc-500">{t('sections.forum')}</div>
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
        <div className="mt-5 space-y-3">
          {threads.map((thread) => (
            <Link
              key={thread.id}
              href={`/forum/${thread.id}`}
              className="block rounded-2xl border border-white/8 bg-black/20 p-4 transition hover:border-red-500/25 hover:bg-white/[0.04]"
            >
              <div className="text-sm font-semibold text-white">{thread.title}</div>
              {thread.created_at ? (
                <div className="mt-1 text-xs uppercase tracking-[0.22em] text-zinc-500">
                  {formatDate(thread.created_at, locale)}
                </div>
              ) : null}
              {thread.source_url ? (
                <div className="mt-2 text-xs text-zinc-500">{t('forum.fromVk')}</div>
              ) : null}
            </Link>
          ))}
          {!threads.length ? <p className="text-sm text-zinc-400">{t('empty.threads')}</p> : null}
        </div>
      </section>
    </>
  )
}

export async function getStaticProps({ locale }) {
  return {
    props: {
      ...(await serverSideTranslations(locale || 'en-GB', ['common'])),
    },
  }
}
