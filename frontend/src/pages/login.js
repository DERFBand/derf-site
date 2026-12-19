import Head from 'next/head'
import { useRouter } from 'next/router'
import { useState } from 'react'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import { useAuth } from '../context/AuthContext'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'

export default function Login() {
  const router = useRouter()
  const { t } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const { user, loading, login, register, logout } = useAuth()
  const [mode, setMode] = useState('signIn')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      if (mode === 'signUp') {
        await register({ username, email: email || null, password })
      } else {
        await login(username, password)
      }
      await router.push('/')
    } catch {
      setError(mode === 'signUp' ? t('auth.registerFailed') : t('auth.failed'))
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Head>
        <title>{buildPageTitle(t(mode === 'signUp' ? 'pages.register' : 'pages.login'), siteName)}</title>
        <meta name="robots" content="noindex" />
      </Head>

      <section className="mx-auto max-w-md px-4 py-12 md:px-6">
        <h1 className="font-heading text-5xl tracking-[0.12em] text-white">
          {t(mode === 'signUp' ? 'pages.register' : 'pages.login')}
        </h1>
        <p className="mt-4 text-sm leading-6 text-zinc-400">{t('auth.subtitle')}</p>

        {!loading && user ? (
          <div className="mt-8 space-y-4">
            <p className="text-sm text-zinc-200">
              {t('auth.welcome')} {user.username}
            </p>
            <button
              type="button"
              onClick={logout}
              className="rounded-full bg-red-500/15 px-4 py-2 text-sm font-semibold text-red-200"
            >
              {t('actions.logout')}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-8 flex gap-2">
              <button
                type="button"
                onClick={() => { setMode('signIn'); setError('') }}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${
                  mode === 'signIn'
                    ? 'bg-gradient-to-r from-red-600 to-rose-700 text-white'
                    : 'border border-white/10 bg-white/5 text-zinc-200'
                }`}
              >
                {t('actions.signIn')}
              </button>
              <button
                type="button"
                onClick={() => { setMode('signUp'); setError('') }}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${
                  mode === 'signUp'
                    ? 'bg-gradient-to-r from-red-600 to-rose-700 text-white'
                    : 'border border-white/10 bg-white/5 text-zinc-200'
                }`}
              >
                {t('actions.signUp')}
              </button>
            </div>

            <form className="mt-8 space-y-4" onSubmit={submit}>
              <label className="block text-sm text-zinc-300">
                {t('auth.username')}
                <input
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  required
                />
              </label>
              {mode === 'signUp' ? (
                <label className="block text-sm text-zinc-300">
                  {t('auth.email')}
                  <input
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                  />
                </label>
              ) : null}
              <label className="block text-sm text-zinc-300">
                {t('auth.password')}
                <input
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                  required
                />
              </label>
              {error ? <p className="text-sm text-red-300">{error}</p> : null}
              <button
                type="submit"
                disabled={pending}
                className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {mode === 'signUp' ? t('actions.signUp') : t('actions.signIn')}
              </button>
            </form>
          </>
        )}
      </section>
    </>
  )
}

export async function getStaticProps({ locale }) {
  return {
    props: {
      ...(await serverSideTranslations(locale || DEFAULT_LOCALE, ['common'])),
    },
  }
}
