import { useTranslation } from "next-i18next";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";
import CatalogStatus from "../components/CatalogStatus";
import MediaGrid from "../components/MediaGrid";
import PageHead from "../components/PageHead";
import { useSiteSettings } from "../context/SiteSettingsContext";
import { fetchMediaList } from "../lib/contentApi";
import { DEFAULT_LOCALE, catalogLang } from "../lib/locale";
import { albumChips, groupMediaByAlbum, sortMedia } from "../lib/mediaOrder";
import { buildPageTitle } from "../lib/pageTitle";
import { useLocalizedCatalog } from "../lib/useLocalizedCatalog";
import { usePrerenderReady } from "../lib/usePrerenderReady";
import { groupVideos } from "../lib/videoGroups";

const PAGE_SIZE = 24;
const EMPTY_ITEMS = [];

async function fetchSortedMedia(lang) {
  const data = await fetchMediaList({ lang });
  return sortMedia(data);
}

// Gallery card titles: see mediaCardLabel in MediaGrid (issue #262).
const EMPTY_LABEL_BY_FILTER = {
  photo: "empty.photos",
  video: "empty.videos",
  audio: "empty.audio",
};

function groupTitle(group, t) {
  if (group.kind === "rehearsal") {
    return group.date ? `${t("filters.rehearsal")} ${group.date}` : t("filters.rehearsal");
  }
  if (group.kind === "trailer") {
    return group.song ? `${group.song}, ${t("filters.trailer")}` : t("filters.trailer");
  }
  if (group.kind === "song") return group.label;
  if (group.kind === "other") return group.label || t("filters.otherVideos");
  return group.label || t("filters.otherVideos");
}

function groupLibrary(items, filter, videoMode, t, lang) {
  if (filter === "video") {
    return groupVideos(items, videoMode, lang).map((group) => ({
      key: group.key,
      title: groupTitle(group, t),
      items: group.items,
    }));
  }
  if (filter !== "all")
    return groupMediaByAlbum(items).map((group) => ({
      key: `album:${group.key}`,
      title: group.title,
      items: group.items,
    }));

  const groups = [];
  const videos = [];
  const albums = [];
  const albumIndex = new Map();
  const flushVideos = () => {
    if (!videos.length) return;
    for (const group of groupVideos(videos, "concert", lang)) {
      groups.push({
        key: group.key,
        title: groupTitle(group, t),
        items: group.items,
      });
    }
    videos.length = 0;
  };
  const flushAlbums = () => {
    if (!albums.length) return;
    for (const group of groupMediaByAlbum(albums)) {
      const key = `album:${group.key}`;
      const existing = albumIndex.get(key);
      if (existing) {
        existing.items.push(...group.items);
        continue;
      }
      const next = { key, title: group.title, items: group.items };
      albumIndex.set(key, next);
      groups.push(next);
    }
    albums.length = 0;
  };
  for (const item of items) {
    if (item.media_type === "video") {
      flushAlbums();
      videos.push(item);
      continue;
    }
    flushVideos();
    albums.push(item);
  }
  flushAlbums();
  flushVideos();
  return groups;
}

function visibleGroups(groups, visibleCount) {
  const shown = [];
  let count = 0;
  for (const group of groups) {
    if (count >= visibleCount && shown.length) break;
    shown.push(group);
    count += group.items.length;
  }
  return shown;
}

export default function Media({
  initialMediaItems = EMPTY_ITEMS,
  catalogLang: staticCatalogLang = null,
  catalogFailed = false,
  hydrateMediaFromApi = false,
}) {
  const router = useRouter();
  const { t, i18n } = useTranslation("common");
  const lang = catalogLang(i18n.language || DEFAULT_LOCALE);
  const { siteName } = useSiteSettings();
  const {
    value: items,
    loading,
    failed,
  } = useLocalizedCatalog({
    staticLang: hydrateMediaFromApi ? null : staticCatalogLang,
    initialValue: initialMediaItems,
    fetchValue: fetchSortedMedia,
    initiallyFailed: catalogFailed,
  });
  usePrerenderReady(!loading);
  const [filter, setFilter] = useState("photo");
  const [album, setAlbum] = useState("all");
  const [videoMode, setVideoMode] = useState("concert");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => {
    if (!router.isReady) return;
    const albumQuery = router.query.album;
    if (typeof albumQuery === "string" && albumQuery.startsWith("album:")) {
      setAlbum(albumQuery);
      setFilter("photo");
      setVisibleCount(PAGE_SIZE);
      return;
    }
    setAlbum("all");
  }, [router.isReady, router.query.album]);

  const catalogItems = useMemo(() => items || [], [items]);

  const typed = useMemo(
    () =>
      filter === "all" ? catalogItems : catalogItems.filter((item) => item.media_type === filter),
    [filter, catalogItems],
  );

  const groups = useMemo(
    () => groupLibrary(typed, filter, videoMode, t, lang),
    [filter, lang, t, typed, videoMode],
  );

  const chips = useMemo(() => {
    if (filter === "video") return groups.map((group) => ({ key: group.key, title: group.title }));
    const albums = filter === "all" ? typed.filter((item) => item.media_type !== "video") : typed;
    return albumChips(albums).map((chip) => ({ key: `album:${chip.key}`, title: chip.title }));
  }, [filter, groups, typed]);

  const filteredGroups = useMemo(() => {
    if (album === "all") return groups;
    return groups.filter((group) => group.key === album);
  }, [album, groups]);

  const filteredCount = filteredGroups.reduce((count, group) => count + group.items.length, 0);
  const shown = visibleGroups(filteredGroups, visibleCount);

  const changeFilter = (value) => {
    setFilter(value);
    setAlbum("all");
    setVisibleCount(PAGE_SIZE);
  };

  const changeAlbum = (value) => {
    setAlbum(value);
    setVisibleCount(PAGE_SIZE);
  };

  const changeVideoMode = (value) => {
    setVideoMode(value);
    setAlbum("all");
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <>
      <PageHead
        title={buildPageTitle(t("sections.media"), siteName)}
        description={t("meta.pages.media")}
      />

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="text-xs text-zinc-500">{t("brand")}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t("sections.media")}</h1>

        <div className="mt-8 flex flex-wrap gap-2">
          {["photo", "video", "audio", "all"].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => changeFilter(value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                filter === value
                  ? "bg-gradient-to-r from-red-600 to-rose-700 text-white"
                  : "border border-white/10 bg-white/5 text-zinc-200 hover:border-white/20 hover:bg-white/10"
              }`}
            >
              {value === "all"
                ? t("filters.all")
                : value === "photo"
                  ? t("filters.photos")
                  : value === "video"
                    ? t("filters.videos")
                    : t("filters.audio")}
            </button>
          ))}
        </div>

        {filter === "video" ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {["concert", "song"].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => changeVideoMode(value)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  videoMode === value
                    ? "bg-white/15 text-white"
                    : "border border-white/10 bg-white/5 text-zinc-300 hover:border-white/20"
                }`}
              >
                {value === "concert" ? t("filters.byConcert") : t("filters.bySong")}
              </button>
            ))}
          </div>
        ) : null}

        {chips.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => changeAlbum("all")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                album === "all"
                  ? "bg-white/15 text-white"
                  : "border border-white/10 bg-white/5 text-zinc-300 hover:border-white/20"
              }`}
            >
              {filter === "video"
                ? videoMode === "song"
                  ? t("filters.allSongs")
                  : t("filters.allConcerts")
                : t("filters.allAlbums")}
            </button>
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => changeAlbum(chip.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  album === chip.key
                    ? "bg-white/15 text-white"
                    : "border border-white/10 bg-white/5 text-zinc-300 hover:border-white/20"
                }`}
              >
                {chip.title}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-8 space-y-10">
          {shown.map((group) => (
            <section key={group.key}>
              {group.title ? (
                <h2 className="mb-4 text-2xl font-semibold text-white">{group.title}</h2>
              ) : null}
              <MediaGrid items={group.items} />
            </section>
          ))}
          <CatalogStatus
            loading={loading}
            failed={failed}
            empty={!filteredCount}
            loadingLabel={t("status.loading")}
            failedLabel={t("status.failed")}
            emptyLabel={t(EMPTY_LABEL_BY_FILTER[filter] || "empty.media")}
          />
          {visibleCount < filteredCount ? (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              className="rounded-full border border-white/10 bg-white/5 px-5 py-2 text-sm font-semibold text-zinc-100 hover:border-white/20"
            >
              {t("actions.loadMore")}
            </button>
          ) : null}
        </div>
      </section>
    </>
  );
}

export async function getStaticProps({ locale }) {
  const { buildCatalogPageProps } = await import("../lib/catalogStaticPaths.server");
  const { loadSortedMedia } = await import("../lib/contentServer");
  return buildCatalogPageProps(
    locale,
    async (lang) => {
      await loadSortedMedia(lang);
      return { initialMediaItems: EMPTY_ITEMS, hydrateMediaFromApi: true };
    },
    { initialMediaItems: EMPTY_ITEMS, hydrateMediaFromApi: true },
  );
}
