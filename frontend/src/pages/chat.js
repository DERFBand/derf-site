import Head from 'next/head'
import { useTranslation } from 'next-i18next'
import { useEffect, useRef, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import { useSiteSettings } from '../context/SiteSettingsContext'
import { LIVE_CHAT_ROOM, chatSocketUrl, fetchChatMessages } from '../lib/chatApi'
import { buildPageTitle } from '../lib/pageTitle'

function formatDate(value, locale) {
  if (!value) return ''
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export default function Chat() {
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [connected, setConnected] = useState(false)
  const socketRef = useRef(null)
  const locale = i18n.language || 'en'

  useEffect(() => {
    let cancelled = false
    let reconnectTimer

    const loadHistory = () => fetchChatMessages(LIVE_CHAT_ROOM)
      .then((history) => {
        if (!cancelled) setMessages(history)
      })
      .catch((error) => console.error(error))

    const connect = () => {
      const socket = new WebSocket(chatSocketUrl(LIVE_CHAT_ROOM))
      socketRef.current = socket
      socket.onopen = () => {
        if (!cancelled) setConnected(true)
      }
      socket.onmessage = (event) => {
        if (cancelled) return
        setMessages((current) => [
          ...current,
          {
            id: `live-${current.length}-${event.data}`,
            content: event.data,
            sent_at: new Date().toISOString(),
          },
        ])
      }
      socket.onclose = () => {
        if (cancelled) return
        setConnected(false)
        reconnectTimer = setTimeout(() => {
          loadHistory().finally(() => {
            if (!cancelled) connect()
          })
        }, 1000)
      }
    }

    loadHistory().finally(() => {
      if (!cancelled) connect()
    })

    return () => {
      cancelled = true
      clearTimeout(reconnectTimer)
      const socket = socketRef.current
      socketRef.current = null
      if (socket) {
        socket.onclose = null
        socket.close()
      }
    }
  }, [])

  const submit = (event) => {
    event.preventDefault()
    const socket = socketRef.current
    if (!draft.trim() || !socket || socket.readyState !== WebSocket.OPEN) return
    socket.send(draft.trim())
    setDraft('')
  }

  return (
    <>
      <Head>
        <title>{buildPageTitle(t('pages.chat'), siteName)}</title>
      </Head>

      <section className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <div className="text-xs uppercase tracking-[0.24em] text-zinc-500">{t('sections.chat')}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('pages.chat')}</h1>
        <p className="mt-3 text-sm text-zinc-500">{connected ? t('chat.connected') : t('chat.reconnecting')}</p>

        <h2 className="mt-8 text-2xl font-semibold text-white">{t('sections.recentMessages')}</h2>
        <div className="mt-5 space-y-3">
          {messages.map((message) => (
            <article key={message.id} className="rounded-2xl border border-white/8 bg-black/20 p-4">
              <p className="text-sm leading-6 text-zinc-200">{message.content}</p>
              {message.sent_at ? (
                <div className="mt-2 text-xs uppercase tracking-[0.22em] text-zinc-500">
                  {formatDate(message.sent_at, locale)}
                </div>
              ) : null}
            </article>
          ))}
          {!messages.length ? <p className="text-sm text-zinc-400">{t('empty.messages')}</p> : null}
        </div>

        <form className="mt-8 flex flex-col gap-3 md:flex-row" onSubmit={submit}>
          <label className="sr-only" htmlFor="chat-draft">{t('chat.placeholder')}</label>
          <input
            id="chat-draft"
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('chat.placeholder')}
          />
          <button
            type="submit"
            disabled={!connected}
            className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {t('actions.send')}
          </button>
        </form>
      </section>
    </>
  )
}

export async function getStaticProps({ locale }) {
  return {
    props: {
      ...(await serverSideTranslations(locale || 'en', ['common'])),
    },
  }
}
