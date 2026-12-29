import { useTranslation } from "next-i18next";
import Link from "next/link";

import { dateLocale } from "../lib/locale";
import PlainTextWithLinks from "../lib/plainTextWithLinks";
import { formatShowDate, offersShowTickets } from "../lib/showTime";
import ShowImage from "./ShowImage";

function formatDate(value, locale) {
  return formatShowDate(value, dateLocale(locale), {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const posterFrameClass =
  "aspect-[3/4] w-full shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-950 to-black md:w-48";

export default function EventCard({ event, locale = "en-GB" }) {
  const { t } = useTranslation("common");
  const eventDate = formatDate(event.start_at, locale);
  const place = [event.venue, event.city].filter(Boolean).join(" · ");
  const detailsHref = event.id ? `/shows/${event.id}` : null;

  return (
    <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-lg shadow-black/20 transition hover:-translate-y-1 hover:border-red-500/30 hover:bg-white/[0.05]">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-4 md:flex-row md:items-center">
          {event.image_url ? (
            detailsHref ? (
              <Link href={detailsHref} className={`${posterFrameClass} block`}>
                <ShowImage
                  src={event.image_url}
                  alt={event.title}
                  layout="card"
                  className="rounded-2xl"
                />
              </Link>
            ) : (
              <div className={posterFrameClass}>
                <ShowImage
                  src={event.image_url}
                  alt={event.title}
                  layout="card"
                  className="rounded-2xl"
                />
              </div>
            )
          ) : null}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="text-xs text-zinc-500">{eventDate}</div>
            {detailsHref ? (
              <Link href={detailsHref} className="block">
                <h3 className="text-xl font-semibold text-white">{event.title}</h3>
              </Link>
            ) : (
              <h3 className="text-xl font-semibold text-white">{event.title}</h3>
            )}
            {event.is_cancelled ? (
              <p className="text-sm font-semibold text-red-400">{t("shows.cancelled")}</p>
            ) : null}
            <p className="text-sm text-zinc-400">{place}</p>
            {event.description ? (
              <PlainTextWithLinks
                text={event.description}
                className="max-w-3xl text-sm leading-6 text-zinc-500"
              />
            ) : null}
          </div>
        </div>

        <div className="relative z-10 flex shrink-0 flex-wrap gap-2 md:pt-0 md:self-center">
          {offersShowTickets(event) ? (
            <a
              href={event.ticket_url}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5"
            >
              {t("actions.tickets")}
            </a>
          ) : null}
          {event.source_url ? (
            <a
              href={event.source_url}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:border-white/20 hover:bg-white/10"
            >
              {t("actions.source")}
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
