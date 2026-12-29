import { mediaDate } from "./mediaOrder";
import posterEventLabels from "./posterEventLabels.json";

/** Titles that identify an album but are too vague on an individual card. */
const GENERIC_CARD_LABELS = new Set(["D.E.R.F.", "Posters", "Афиши", "Plakate", "Affiches"]);

const POSTER_ALBUM_TITLES = new Set(["Posters", "Афиши", "Plakate", "Affiches"]);

/** Concert posters whose catalogue row still carries only the album name. */
const POSTER_EVENT_LABELS = {
  457239503: "D.E.R.F. at Underground Metal Fest VI",
  457239508: "D.E.R.F. at Wolfram Fest",
};

function trim(value) {
  return String(value || "").trim();
}

export function isGenericMediaCardLabel(text) {
  const value = trim(text);
  return !value || GENERIC_CARD_LABELS.has(value);
}

function isPosterRow(item) {
  return (
    POSTER_ALBUM_TITLES.has(trim(item?.album_title)) || POSTER_ALBUM_TITLES.has(trim(item?.title))
  );
}

function photoFileSlug(url) {
  const match = trim(url).match(/\/([^/]+)\.(?:jpe?g|png|webp)$/i);
  if (!match) return "";
  const base = match[1];
  if (/^\d+$/.test(base)) return "";
  return base
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatMediaCatalogDate(iso, locale = "en-GB") {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return "";
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(date);
}

/**
 * Visible card title and image alt text for one gallery row.
 * Prefers catalogue title, caption, then album_title; composes event and date
 * when the row still carries only the band or posters album name.
 */
export function mediaCardLabel(item, { t, locale } = {}) {
  const fallback = t ? t("fallback.media") : "Media";
  const title = trim(item?.title);
  const caption = trim(item?.caption);
  const albumTitle = trim(item?.album_title);
  const altText = trim(item?.alt_text);

  for (const candidate of [title, caption, albumTitle, altText]) {
    if (candidate && !isGenericMediaCardLabel(candidate)) return candidate;
  }

  const slug = photoFileSlug(item?.url || item?.thumbnail_url);
  if (slug) return slug;

  const sourceId = trim(item?.source_id);
  if (POSTER_EVENT_LABELS[sourceId]) return POSTER_EVENT_LABELS[sourceId];
  const localeKey = locale?.startsWith("ru") ? "ru" : "en";
  const catalogLabel = posterEventLabels[sourceId]?.[localeKey];
  if (catalogLabel && isPosterRow(item)) return catalogLabel;

  const iso = mediaDate(item);
  const formattedDate = formatMediaCatalogDate(iso, locale);
  if (formattedDate) {
    if (isPosterRow(item)) {
      const posterPrefix = t ? t("media.gigPoster") : "Gig poster";
      return `${posterPrefix} — ${formattedDate}`;
    }
    return `D.E.R.F. — ${formattedDate}`;
  }

  return title || caption || albumTitle || altText || fallback;
}

/** Caption line under the card title; hide duplicate or generic album text. */
export function mediaCardCaption(item, label) {
  const caption = trim(item?.caption);
  if (!caption || caption === label) return "";
  if (isGenericMediaCardLabel(caption)) return "";
  return caption;
}
