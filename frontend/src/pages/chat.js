import { useTranslation } from "next-i18next";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import PageHead from "../components/PageHead";
import { useAuth } from "../context/AuthContext";
import { useSiteSettings } from "../context/SiteSettingsContext";
import { getStoredToken } from "../lib/api";
import { LIVE_CHAT_ROOM, chatSocketUrl, fetchChatMessages, sendChatMessage } from "../lib/chatApi";
import { chatStatusKey } from "../lib/chatStatus";
import { DEFAULT_LOCALE, formatLocaleDate } from "../lib/locale";
import { buildPageTitle } from "../lib/pageTitle";
import { usePrerenderReady } from "../lib/usePrerenderReady";

function formatDate(value, locale) {
  return formatLocaleDate(value, locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

export default function Chat() {
  const { t, i18n } = useTranslation("common");
  const { siteName } = useSiteSettings();
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [historyFailed, setHistoryFailed] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveConnecting, setLiveConnecting] = useState(false);
  const [sending, setSending] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const socketRef = useRef(null);
  const locale = i18n.language || DEFAULT_LOCALE;
  const hasLiveToken = Boolean(user && getStoredToken());

  useEffect(() => {
    let cancelled = false;

    const loadHistory = () =>
      fetchChatMessages(LIVE_CHAT_ROOM)
        .then((history) => {
          if (cancelled) return;
          setHistoryFailed(false);
          setMessages(history);
        })
        .catch(() => {
          if (!cancelled) setHistoryFailed(true);
        })
        .finally(() => {
          if (!cancelled) setHistoryLoaded(true);
        });

    const connect = () => {
      const token = getStoredToken();
      if (!token) {
        setLiveConnecting(false);
        setLiveConnected(false);
        return;
      }
      setLiveConnecting(true);
      const socket = new WebSocket(chatSocketUrl(LIVE_CHAT_ROOM, token));
      socketRef.current = socket;
      socket.onopen = () => {
        if (cancelled) return;
        setLiveConnecting(false);
        setLiveConnected(true);
      };
      socket.onmessage = (event) => {
        if (cancelled) return;
        let payload = event.data;
        try {
          payload = JSON.parse(event.data);
        } catch {
          payload = { content: event.data };
        }
        setMessages((current) => {
          if (payload.id && current.some((message) => message.id === payload.id)) return current;
          return [...current, payload];
        });
      };
      socket.onclose = () => {
        if (cancelled) return;
        setLiveConnecting(false);
        setLiveConnected(false);
      };
    };

    loadHistory();
    connect();
    const pollTimer = setInterval(loadHistory, 4000);

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      const socket = socketRef.current;
      socketRef.current = null;
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      setLiveConnecting(false);
      setLiveConnected(false);
    };
  }, [hasLiveToken]);

  const statusKey = chatStatusKey({ historyFailed, liveConnected, liveConnecting, hasLiveToken });

  usePrerenderReady(historyLoaded);

  const submit = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !user || sending) return;
    setSending(true);
    try {
      const socket = socketRef.current;
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(text);
      } else {
        const saved = await sendChatMessage(LIVE_CHAT_ROOM, text);
        setMessages((current) =>
          current.some((message) => message.id === saved.id) ? current : [...current, saved],
        );
      }
      setDraft("");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <PageHead
        title={buildPageTitle(t("pages.chat"), siteName)}
        description={t("meta.pages.chat")}
        robots="noindex"
      />

      <section className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <div className="text-xs text-zinc-500">{t("sections.chat")}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t("pages.chat")}</h1>
        <p className="mt-3 text-sm text-zinc-500">{t(statusKey)}</p>

        <h2 className="mt-8 text-2xl font-semibold text-white">{t("sections.recentMessages")}</h2>
        <div className="mt-5 space-y-3">
          {messages.map((message) => (
            <article key={message.id} className="rounded-2xl border border-white/8 bg-black/20 p-4">
              <div className="text-xs font-medium text-zinc-400">
                {message.sender_name || t("forum.unknownAuthor")}
              </div>
              <p className="mt-1 text-sm leading-6 text-zinc-200">{message.content}</p>
              {message.sent_at ? (
                <div className="mt-2 text-xs text-zinc-500">
                  {formatDate(message.sent_at, locale)}
                </div>
              ) : null}
            </article>
          ))}
          {!messages.length ? <p className="text-sm text-zinc-400">{t("empty.messages")}</p> : null}
        </div>

        {user ? (
          <form className="mt-8 flex flex-col gap-3 md:flex-row" onSubmit={submit}>
            <label className="sr-only" htmlFor="chat-draft">
              {t("chat.placeholder")}
            </label>
            <input
              id="chat-draft"
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t("chat.placeholder")}
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {t("actions.send")}
            </button>
          </form>
        ) : (
          <p className="mt-8 text-sm text-zinc-400">
            {t("chat.signInToPost")}{" "}
            <Link
              href="/login"
              className="text-zinc-200 underline decoration-white/20 underline-offset-4"
            >
              {t("nav.login")}
            </Link>
          </p>
        )}
      </section>
    </>
  );
}

export async function getStaticProps({ locale }) {
  const { translationsOnlyStaticProps } = require("../lib/catalogStaticPaths.server");
  return translationsOnlyStaticProps(locale);
}
