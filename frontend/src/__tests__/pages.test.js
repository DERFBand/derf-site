jest.mock("next/head", () => ({
  __esModule: true,
  default: ({ children }) => children,
}));

jest.mock("next/router", () => ({
  useRouter: () => ({ locale: "en-GB", isReady: true, query: {} }),
}));

jest.mock("next-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: "en" } }),
}));

jest.mock("../context/SiteSettingsContext", () => ({
  useSiteSettings: () => ({ siteName: "D.E.R.F." }),
}));

jest.mock("../components/Hero", () => {
  function MockHero() {
    return <div>Hero</div>;
  }
  return MockHero;
});
jest.mock("../components/EventCard", () => {
  function MockEventCard({ event }) {
    return <div>{event.title}</div>;
  }
  return MockEventCard;
});
jest.mock("../components/MediaGrid", () => {
  function MockMediaGrid({ items }) {
    return <div>{items.map((item) => item.title || `media:${item.id}`).join(",")}</div>;
  }
  return MockMediaGrid;
});

jest.mock("../lib/contentApi", () => ({
  fetchHomeContent: jest.fn(),
  fetchMediaList: jest.fn(),
  fetchReleases: jest.fn(),
  fetchSongs: jest.fn(),
  fetchPressItems: jest.fn(),
  fetchEvents: jest.fn(),
  fetchSiteLinks: jest.fn(),
}));

import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import {
  fetchEvents,
  fetchHomeContent,
  fetchMediaList,
  fetchPressItems,
  fetchReleases,
  fetchSiteLinks,
  fetchSongs,
} from "../lib/contentApi";
import Home from "../pages/index";
import Media from "../pages/media";
import Music from "../pages/music";
import Press from "../pages/press";
import Shows from "../pages/shows";

describe("pages data loading", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchSongs.mockResolvedValue([]);
    fetchSiteLinks.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("loads and renders home", async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: "Rel" },
      next_event: {
        id: 2,
        title: "Show",
        venue: "A",
        city: "B",
        start_at: "2026-01-01T10:00:00",
        ticket_url: "https://vk.cc/d0pF1t",
      },
      press_items: [],
      featured_media: [],
    });
    fetchMediaList.mockResolvedValueOnce([]);
    render(<Home />);
    await waitFor(() => expect(fetchHomeContent).toHaveBeenCalledWith("en"));
    expect(fetchMediaList).toHaveBeenCalledWith({ featured_only: true, lang: "en" });
    expect(screen.getByText("Hero")).toBeInTheDocument();
    expect(screen.getByText("home.musicLead")).toBeInTheDocument();
    expect(screen.getByText("about.body")).toBeInTheDocument();
    expect(screen.getByText("about.alexey")).toBeInTheDocument();
    expect(screen.getByText("about.stanislav")).toBeInTheDocument();
    expect(screen.getByText("about.andrey")).toBeInTheDocument();
    expect(screen.getByText("about.contactPerson")).toBeInTheDocument();
    expect(screen.getByText("about.contactRole")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "D.E.R.F.Metal.Band@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:D.E.R.F.Metal.Band@gmail.com",
    );
  });

  it("does not call a missing latest-release title an empty catalog", async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: null },
      next_event: null,
      press_items: [],
      featured_media: [],
    });
    fetchMediaList.mockResolvedValueOnce([]);
    render(<Home />);
    await waitFor(() => expect(fetchHomeContent).toHaveBeenCalled());
    expect(screen.queryByText("sections.latestRelease")).not.toBeInTheDocument();
    expect(screen.queryByText("empty.releases")).not.toBeInTheDocument();
  });

  it.each([
    [Music, "sections.music", () => fetchReleases.mockResolvedValueOnce([])],
    [Shows, "sections.shows", () => fetchEvents.mockResolvedValueOnce([])],
    [Press, "sections.press", () => fetchPressItems.mockResolvedValueOnce([])],
    [Media, "sections.media", () => fetchMediaList.mockResolvedValueOnce([])],
  ])("shows the brand eyebrow and one %s heading", async (Page, sectionKey, primeFetch) => {
    primeFetch();
    render(<Page />);
    await waitFor(() => expect(screen.getByText("brand")).toBeInTheDocument());
    expect(screen.getAllByText(sectionKey)).toHaveLength(1);
  });

  it("loads and renders music", async () => {
    fetchReleases.mockResolvedValueOnce([
      {
        id: 1,
        slug: "UXd3W",
        title: "Vollständig",
        cover_url: "https://example.com/cover.jpg",
        release_date: "2025-08-15T00:00:00",
        external_url: "https://band.link/UXd3W",
        streaming_links: [
          { service: "spotify", url: "https://open.spotify.com/album/2J79c26jw3fviDgsM2tDVl" },
          { service: "yandex", url: "https://music.yandex.ru/album/37870959" },
          { service: "vk", url: "https://music.vk.com/link/VVDuG" },
          {
            service: "apple",
            url: "https://music.apple.com/us/album/vollst%C3%A4ndig-single/1833993509",
          },
          { service: "deezer", url: "https://www.deezer.com/album/806683471" },
          { service: "kion", url: "https://music.mts.ru/album/37870959" },
          { service: "zvuk", url: "https://zvuk.com/release/40824805" },
          { service: "youtube-music", url: "https://music.youtube.com/watch?v=TTzgTo5lWBg" },
        ],
        unavailable_services: [],
        description:
          "Recording, mixing, mastering, and distribution: Dasha Nikulina, Dmitry Prokopyev, and Captain Drake recording studio.",
      },
    ]);
    fetchSongs.mockResolvedValueOnce([
      {
        id: 1,
        slug: "vollstandig",
        title: "Vollständig",
        language: "de",
        author: "Alexey Dobrov",
        year_label: "2014",
        duration: "3:50",
        recording_credit:
          "Recorded, mixed, and mastered with Dasha Nikulina, Dmitry Prokopyev, " +
          "and Captain Drake recording studio.",
        source_url: "https://vk.com/@derfmusic-teksty-pesen-derf",
      },
      {
        id: 2,
        slug: "schmerz",
        title: "Schmerz",
        language: "de,fr,en,ru",
        author: "Alexey Dobrov",
        image_url: "https://example.com/song-schmerz.jpg",
        source_url: "https://vk.com/@derfmusic-teksty-pesen-derf",
      },
    ]);
    render(<Music />);
    await waitFor(() => expect(screen.getAllByText("Vollständig").length).toBeGreaterThan(0));
    expect(screen.getByRole("link", { name: "Vollständig" })).toHaveAttribute(
      "href",
      "/music/vollstandig",
    );
    expect(screen.getByRole("link", { name: "Schmerz" })).toHaveAttribute("href", "/music/schmerz");
    expect(screen.queryByText("UXd3W")).not.toBeInTheDocument();
    const releaseCover = screen.getByRole("img", { name: "Vollständig" });
    expect(releaseCover).toHaveAttribute("src", "https://example.com/cover.jpg");
    expect(releaseCover).toHaveClass("object-contain");
    expect(releaseCover).not.toHaveClass("object-cover");
    expect(releaseCover.parentElement).toHaveClass("aspect-square");
    expect(releaseCover.parentElement).not.toHaveClass("aspect-[16/10]");
    const streamingLinks = screen.getAllByRole("link", { name: "actions.streaming" });
    expect(streamingLinks.length).toBeGreaterThan(0);
    for (const link of streamingLinks) {
      expect(link).toHaveAttribute("href", "https://band.link/UXd3W");
    }
    expect(screen.getByRole("link", { name: "music.services.spotify" })).toHaveAttribute(
      "href",
      "https://open.spotify.com/album/2J79c26jw3fviDgsM2tDVl",
    );
    expect(screen.getByRole("link", { name: "music.services.yandex" })).toHaveAttribute(
      "href",
      "https://music.yandex.ru/album/37870959",
    );
    expect(screen.getByRole("link", { name: "music.services.vk" })).toHaveAttribute(
      "href",
      "https://music.vk.com/link/VVDuG",
    );
    expect(screen.getByRole("link", { name: "music.services.apple" })).toHaveAttribute(
      "href",
      "https://music.apple.com/us/album/vollst%C3%A4ndig-single/1833993509",
    );
    expect(screen.getByRole("link", { name: "music.services.deezer" })).toHaveAttribute(
      "href",
      "https://www.deezer.com/album/806683471",
    );
    expect(screen.getByRole("link", { name: "music.services.kion" })).toHaveAttribute(
      "href",
      "https://music.mts.ru/album/37870959",
    );
    expect(screen.getByRole("link", { name: "music.services.youtube-music" })).toHaveAttribute(
      "href",
      "https://music.youtube.com/watch?v=TTzgTo5lWBg",
    );
    expect(screen.getByRole("link", { name: "music.services.zvuk" })).toHaveAttribute(
      "href",
      "https://zvuk.com/release/40824805",
    );
    expect(
      screen.getByRole("link", { name: "music.services.spotify" }).querySelector("svg"),
    ).not.toBeNull();
    for (const link of screen.getAllByRole("link", { name: "actions.streaming" })) {
      expect(link.querySelector("svg")).not.toBeNull();
    }
    expect(screen.getByText("music.youtubeMusicTopic")).toBeInTheDocument();
    expect(screen.queryByText("music.notOnService")).not.toBeInTheDocument();
    const studioCredits = screen.getAllByText(/Captain Drake recording studio/);
    expect(studioCredits).toHaveLength(2);
    expect(studioCredits.every((node) => node.className.includes("text-xs"))).toBe(true);
    const releaseDate = screen.getByText("15 August 2025");
    expect(screen.queryByText(/00:00/)).not.toBeInTheDocument();
    expect(
      releaseDate.compareDocumentPosition(studioCredits[0]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const songImage = screen.getByRole("img", { name: "Schmerz" });
    expect(songImage).toHaveAttribute("src", "https://example.com/song-schmerz.jpg");
    expect(songImage).toHaveClass("object-contain");
    expect(songImage).not.toHaveClass("object-cover");
    expect(songImage).not.toHaveClass("aspect-[16/10]");
    expect(screen.getAllByRole("img", { name: "Vollständig" })).toEqual([releaseCover]);
    expect(screen.getByText(/music\.languages\.de/)).toBeInTheDocument();
    expect(screen.getByText(/music\.languageSections/)).toBeInTheDocument();
    expect(screen.getAllByText(/music\.authors\.alexeyDobrov/).length).toBeGreaterThan(0);
    expect(screen.getByText(/2014/)).toBeInTheDocument();
    expect(screen.getByText(/3:50/)).toBeInTheDocument();
    expect(screen.getAllByText(/Captain Drake recording studio/)).toHaveLength(2);
    const lyricsLinks = screen.getAllByRole("link", { name: "music.lyrics" });
    expect(lyricsLinks).toHaveLength(2);
    for (const link of lyricsLinks) {
      expect(link).toHaveAttribute("href", "https://vk.com/@derfmusic-teksty-pesen-derf");
    }
  });

  it("plays each release on the music page without a Spotify preview", async () => {
    fetchReleases.mockResolvedValueOnce([
      {
        id: 1,
        slug: "UXd3W",
        title: "Vollständig",
        playback_url: "https://www.youtube.com/watch?v=TTzgTo5lWBg",
        external_url: "https://band.link/UXd3W",
      },
      {
        id: 2,
        slug: "SJMpv",
        title: "Hideout",
        playback_url: "/assets/audio/hideout.mp3",
        external_url: "https://band.link/SJMpv",
      },
    ]);
    fetchSongs.mockResolvedValueOnce([]);
    render(<Music />);
    await waitFor(() =>
      expect(screen.getByTitle("Vollständig")).toHaveAttribute(
        "src",
        "https://www.youtube.com/embed/TTzgTo5lWBg",
      ),
    );
    expect(screen.getByLabelText("Hideout")).toHaveAttribute("src", "/assets/audio/hideout.mp3");
    expect(screen.queryByTitle("Hideout")).not.toBeInTheDocument();
    expect(document.querySelector('iframe[src*="spotify"]')).toBeNull();
  });

  it("plays Hideout and Vollständig song cards as published clips without a Spotify preview", async () => {
    fetchReleases.mockResolvedValueOnce([]);
    fetchSongs.mockResolvedValueOnce([
      {
        id: 1,
        slug: "hideout",
        title: "Hideout",
        playback_url: "https://vkvideo.ru/video-211531138_456239189",
      },
      {
        id: 2,
        slug: "vollstandig",
        title: "Vollständig",
        playback_url: "https://www.youtube.com/watch?v=TTzgTo5lWBg",
      },
    ]);
    render(<Music />);
    await waitFor(() =>
      expect(screen.getByTitle("Hideout")).toHaveAttribute(
        "src",
        "https://vk.com/video_ext.php?oid=-211531138&id=456239189&hd=2",
      ),
    );
    expect(screen.getByTitle("Vollständig")).toHaveAttribute(
      "src",
      "https://www.youtube.com/embed/TTzgTo5lWBg",
    );
    expect(screen.queryByLabelText("Hideout")).not.toBeInTheDocument();
    expect(document.querySelector('iframe[src*="spotify"]')).toBeNull();
  });

  it("keeps a song still as the poster until the visitor starts the video", async () => {
    fetchReleases.mockResolvedValueOnce([]);
    fetchSongs.mockResolvedValueOnce([
      {
        id: 1,
        slug: "vampir",
        title: "Вампир",
        image_url: "/assets/gallery/videos/vk-456239185.jpg",
        playback_url: "https://vkvideo.ru/video-211531138_456239185",
        source_url: "https://vk.com/@derfmusic-teksty-pesen-derf",
      },
      {
        id: 2,
        slug: "hideout",
        title: "Hideout",
        image_url: "/assets/gallery/videos/vk-456239189.jpg",
        playback_url: "/assets/audio/hideout.mp3",
        source_url: "https://vk.com/@derfmusic-teksty-pesen-derf",
      },
    ]);
    render(<Music />);
    await waitFor(() => expect(screen.getByRole("img", { name: "Вампир" })).toBeInTheDocument());

    const vampirCard = screen.getByRole("heading", { name: "Вампир" }).closest("article");
    expect(vampirCard.querySelector("img")).toHaveAttribute(
      "src",
      "/assets/gallery/videos/vk-456239185.jpg",
    );
    expect(vampirCard.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("link", { name: "Вампир" })).toHaveAttribute("href", "/music/vampir");
    expect(screen.getAllByRole("link", { name: "music.lyrics" })[0]).toHaveAttribute(
      "href",
      "https://vk.com/@derfmusic-teksty-pesen-derf",
    );

    fireEvent.click(screen.getByRole("button", { name: "actions.play" }));
    expect(vampirCard.querySelector("img")).toBeNull();
    expect(screen.getByTitle("Вампир")).toHaveAttribute(
      "src",
      "https://vk.com/video_ext.php?oid=-211531138&id=456239185&hd=2&autoplay=1",
    );
    expect(screen.getByRole("heading", { name: "Вампир" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Вампир" })).toBeInTheDocument();
    expect(
      vampirCard.querySelector('a[href="https://vk.com/@derfmusic-teksty-pesen-derf"]'),
    ).toHaveTextContent("music.lyrics");

    const hideoutCard = screen.getByRole("heading", { name: "Hideout" }).closest("article");
    expect(hideoutCard.querySelector("img")).toHaveAttribute(
      "src",
      "/assets/gallery/videos/vk-456239189.jpg",
    );
    expect(screen.getByLabelText("Hideout")).toHaveAttribute("src", "/assets/audio/hideout.mp3");
    expect(hideoutCard.querySelector("iframe")).toBeNull();
  });

  it("does not replace a missing release title with the empty-catalog sentence", async () => {
    fetchReleases.mockResolvedValueOnce([
      {
        id: 1,
        slug: "english-only-release",
        title: null,
        cover_url: "https://example.com/cover.jpg",
      },
    ]);
    fetchSongs.mockResolvedValueOnce([]);
    render(<Music />);
    await waitFor(() =>
      expect(screen.getByRole("img", { name: "sections.music" })).toBeInTheDocument(),
    );
    expect(screen.queryByText("empty.releases")).not.toBeInTheDocument();
    expect(screen.queryByText("English only title")).not.toBeInTheDocument();
  });

  it("names Hideout streaming services including Zvuk and keeps the Band.link smart link", async () => {
    fetchReleases.mockResolvedValueOnce([
      {
        id: 2,
        slug: "SJMpv",
        title: "Hideout",
        cover_url: "https://example.com/hideout-cover.jpg",
        external_url: "https://band.link/SJMpv",
        streaming_links: [
          { service: "spotify", url: "https://open.spotify.com/album/6U0hMO7CqsU423dulxNl8Y" },
          { service: "zvuk", url: "https://zvuk.com/release/39699247" },
          { service: "youtube-music", url: "https://music.youtube.com/watch?v=JsUwmc7IghY" },
        ],
        unavailable_services: [],
      },
    ]);
    fetchSongs.mockResolvedValueOnce([]);
    render(<Music />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Hideout" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: "music.services.spotify" })).toHaveAttribute(
      "href",
      "https://open.spotify.com/album/6U0hMO7CqsU423dulxNl8Y",
    );
    expect(screen.getByRole("link", { name: "music.services.zvuk" })).toHaveAttribute(
      "href",
      "https://zvuk.com/release/39699247",
    );
    expect(screen.getByRole("link", { name: "music.services.youtube-music" })).toHaveAttribute(
      "href",
      "https://music.youtube.com/watch?v=JsUwmc7IghY",
    );
    expect(screen.getByText("music.youtubeMusicTopic")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "music.services.kion" })).not.toBeInTheDocument();
    expect(screen.queryByText("music.notOnService")).not.toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "actions.streaming" })) {
      expect(link).toHaveAttribute("href", "https://band.link/SJMpv");
    }
  });

  it("links Vollständig and Hideout to their Zvuk releases", async () => {
    fetchReleases.mockResolvedValueOnce([
      {
        id: 1,
        slug: "UXd3W",
        title: "Vollständig",
        streaming_links: [
          { service: "spotify", url: "https://open.spotify.com/album/2J79c26jw3fviDgsM2tDVl" },
          { service: "zvuk", url: "https://zvuk.com/release/40824805" },
        ],
        unavailable_services: [],
      },
      {
        id: 2,
        slug: "SJMpv",
        title: "Hideout",
        streaming_links: [
          { service: "spotify", url: "https://open.spotify.com/album/6U0hMO7CqsU423dulxNl8Y" },
          { service: "zvuk", url: "https://zvuk.com/release/39699247" },
        ],
        unavailable_services: [],
      },
    ]);
    fetchSongs.mockResolvedValueOnce([]);
    render(<Music />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Vollständig" })).toBeInTheDocument(),
    );
    const vollstandigCard = screen.getByRole("heading", { name: "Vollständig" }).closest("article");
    const hideoutCard = screen.getByRole("heading", { name: "Hideout" }).closest("article");
    expect(vollstandigCard).not.toHaveTextContent("music.notOnService");
    expect(
      vollstandigCard.querySelector('a[href="https://zvuk.com/release/40824805"]'),
    ).toHaveAttribute("href", "https://zvuk.com/release/40824805");
    expect(hideoutCard).not.toHaveTextContent("music.notOnService");
    expect(
      hideoutCard.querySelector('a[href="https://zvuk.com/release/39699247"]'),
    ).toHaveAttribute("href", "https://zvuk.com/release/39699247");
  });

  it("omits Open release when the headline release has no Band.link URL", async () => {
    fetchReleases.mockResolvedValueOnce([
      {
        id: 1,
        slug: "UXd3W",
        title: "Vollständig",
        cover_url: "https://example.com/cover.jpg",
        release_date: "2025-08-15T00:00:00",
      },
    ]);
    fetchSongs.mockResolvedValueOnce([]);
    render(<Music />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Vollständig" })).toBeInTheDocument(),
    );
    expect(screen.queryByRole("link", { name: "actions.streaming" })).not.toBeInTheDocument();
  });

  it("names the YouTube Music Topic recording only when that service is linked", async () => {
    fetchReleases.mockResolvedValueOnce([
      {
        id: 1,
        slug: "UXd3W",
        title: "Vollständig",
        streaming_links: [
          { service: "youtube-music", url: "https://music.youtube.com/watch?v=TTzgTo5lWBg" },
        ],
        unavailable_services: [],
      },
      {
        id: 2,
        slug: "SJMpv",
        title: "Hideout",
        streaming_links: [
          { service: "spotify", url: "https://open.spotify.com/album/6U0hMO7CqsU423dulxNl8Y" },
        ],
        unavailable_services: [],
      },
    ]);
    fetchSongs.mockResolvedValueOnce([]);
    render(<Music />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Vollständig" })).toBeInTheDocument(),
    );
    const vollstandigCard = screen.getByRole("heading", { name: "Vollständig" }).closest("article");
    const hideoutCard = screen.getByRole("heading", { name: "Hideout" }).closest("article");
    expect(vollstandigCard).toHaveTextContent("music.youtubeMusicTopic");
    expect(
      vollstandigCard.querySelector('a[href="https://music.youtube.com/watch?v=TTzgTo5lWBg"]'),
    ).toHaveAttribute("href", "https://music.youtube.com/watch?v=TTzgTo5lWBg");
    expect(hideoutCard).not.toHaveTextContent("music.youtubeMusicTopic");
    expect(hideoutCard.querySelector('a[href*="music.youtube.com"]')).toBeNull();
    expect(hideoutCard.querySelector('a[href="https://www.youtube.com/@D_E_R_F"]')).toBeNull();
  });

  it("embeds the published clip on Hideout and Vollständig song cards", async () => {
    fetchReleases.mockResolvedValueOnce([
      {
        id: 1,
        slug: "UXd3W",
        title: "Vollständig",
        playback_url: "https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl",
      },
    ]);
    fetchSongs.mockResolvedValueOnce([
      {
        id: 1,
        slug: "hideout",
        title: "Hideout",
        playback_url: "https://vkvideo.ru/video-211531138_456239189",
        source_url: "https://vk.com/@derfmusic-teksty-pesen-derf",
      },
      {
        id: 2,
        slug: "vollstandig",
        title: "Vollständig",
        playback_url: "https://vkvideo.ru/video-211531138_456239183",
        source_url: "https://vk.com/@derfmusic-teksty-pesen-derf",
      },
    ]);
    render(<Music />);
    await waitFor(() => expect(screen.getByTitle("Hideout")).toBeInTheDocument());
    expect(screen.getByTitle("Hideout")).toHaveAttribute(
      "src",
      "https://vk.com/video_ext.php?oid=-211531138&id=456239189&hd=2",
    );
    const vollstandigFrames = screen.getAllByTitle("Vollständig");
    expect(vollstandigFrames.map((frame) => frame.getAttribute("src"))).toEqual(
      expect.arrayContaining([
        "https://open.spotify.com/embed/album/2J79c26jw3fviDgsM2tDVl",
        "https://vk.com/video_ext.php?oid=-211531138&id=456239183&hd=2",
      ]),
    );
  });

  it("plays the Hideout and Vollständig clips from the homepage song list", async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: "Hideout" },
      next_event: null,
      press_items: [],
      featured_media: [],
    });
    fetchMediaList.mockResolvedValueOnce([]);
    fetchSongs.mockResolvedValue([
      {
        id: 3,
        slug: "hideout",
        title: "Hideout",
        language: "en",
        playback_url: "https://vkvideo.ru/video-211531138_456239189",
      },
      {
        id: 4,
        slug: "vollstandig",
        title: "Vollständig",
        language: "de",
        playback_url: "https://vkvideo.ru/video-211531138_456239183",
      },
    ]);
    render(<Home />);
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: "actions.play" })).toHaveLength(2),
    );
    fireEvent.click(screen.getAllByRole("button", { name: "actions.play" })[0]);
    expect(screen.getByTitle("Hideout")).toHaveAttribute(
      "src",
      "https://vk.com/video_ext.php?oid=-211531138&id=456239189&hd=2",
    );
    fireEvent.click(screen.getByRole("button", { name: "actions.play" }));
    expect(screen.getByTitle("Vollständig")).toHaveAttribute(
      "src",
      "https://vk.com/video_ext.php?oid=-211531138&id=456239183&hd=2",
    );
  });

  it("lists a live song that has no lyric article", async () => {
    fetchReleases.mockResolvedValueOnce([]);
    fetchSongs.mockResolvedValueOnce([
      {
        id: 2,
        slug: "lovets",
        title: "Ловец",
        is_live: true,
        source_url: "https://vkvideo.ru/@derfmusic/all",
      },
    ]);
    render(<Music />);
    await waitFor(() => expect(screen.getByText("Ловец")).toBeInTheDocument());
    expect(screen.getByText("music.playedLive")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "music.liveVideo" })).toHaveAttribute(
      "href",
      "https://vkvideo.ru/@derfmusic/all",
    );
  });

  it("loads and renders press", async () => {
    fetchPressItems.mockResolvedValueOnce([
      { id: 1, title: "Press", url: "https://example.com", kind: "article" },
    ]);
    render(<Press />);
    await waitFor(() => expect(fetchPressItems).toHaveBeenCalled());
    expect(screen.getByText("Press")).toBeInTheDocument();
    expect(screen.getByText("press.kinds.article")).toBeInTheDocument();
  });

  it("renders a press card image from item.image_url", async () => {
    fetchPressItems.mockResolvedValueOnce([
      {
        id: 1,
        title: "Press",
        url: "https://example.com",
        kind: "article",
        source: "VK",
        published_at: "2025-09-22T00:36:25",
        description: "Interview notes",
        image_url: "/assets/press/credits-post-1.jpg",
      },
    ]);
    render(<Press />);
    await waitFor(() => expect(screen.getByRole("img", { name: "Press" })).toBeInTheDocument());
    const image = screen.getByRole("img", { name: "Press" });
    expect(image).toHaveAttribute("src", "/assets/press/credits-post-1.jpg");
    expect(image).toHaveClass("h-full");
    expect(image).toHaveClass("w-full");
    expect(image).toHaveClass("object-contain");
    expect(image).not.toHaveClass("h-auto");
    expect(image).not.toHaveClass("object-cover");
    expect(image.parentElement).toHaveClass("aspect-square");
    expect(image.parentElement).not.toHaveClass("aspect-[16/10]");
    expect(screen.getByText("Press")).toBeInTheDocument();
    expect(screen.getByText("press.kinds.article")).toBeInTheDocument();
    expect(screen.queryByText("article")).not.toBeInTheDocument();
    expect(screen.getByText(/VK/)).toBeInTheDocument();
    expect(screen.getByText(/2025/)).toBeInTheDocument();
    expect(screen.getByText("Interview notes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Press/ })).toHaveAttribute(
      "href",
      "https://example.com",
    );
  });

  it("puts neighbouring press pictures in the same square frame", async () => {
    fetchPressItems.mockResolvedValueOnce([
      {
        id: 1,
        title: "Thanks",
        url: "https://example.com/thanks",
        kind: "article",
        image_url: "/assets/press/credits-post-1.jpg",
      },
      {
        id: 2,
        title: "Lyrics",
        url: "https://example.com/lyrics",
        kind: "article",
        image_url: "/assets/press/song-lyrics.jpg",
      },
    ]);
    render(<Press />);
    await waitFor(() => expect(screen.getByRole("img", { name: "Thanks" })).toBeInTheDocument());
    const thanks = screen.getByRole("img", { name: "Thanks" });
    const lyrics = screen.getByRole("img", { name: "Lyrics" });
    expect(thanks.parentElement.className).toBe(lyrics.parentElement.className);
    expect(thanks.parentElement).toHaveClass("aspect-square");
    expect(lyrics.parentElement).toHaveClass("aspect-square");
    expect(thanks).toHaveClass("object-contain");
    expect(lyrics).toHaveClass("object-contain");
  });

  it("renders no press card image when image_url is missing", async () => {
    fetchPressItems.mockResolvedValueOnce([
      { id: 1, title: "Press", url: "https://example.com", kind: "article" },
    ]);
    render(<Press />);
    await waitFor(() => expect(screen.getByText("Press")).toBeInTheDocument());
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("uses an empty alt when a press card picture has no title", async () => {
    fetchPressItems.mockResolvedValueOnce([
      {
        id: 1,
        url: "https://example.com",
        kind: "article",
        image_url: "/assets/press/credits-post-1.jpg",
      },
    ]);
    render(<Press />);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: /example.com/ })).toBeInTheDocument(),
    );
    const image = screen.getByRole("link", { name: /example.com/ }).querySelector("img");
    expect(image).toHaveAttribute("alt", "");
    expect(image).toHaveAttribute("src", "/assets/press/credits-post-1.jpg");
  });

  it("renders an interview with a translated kind, a source, and a date", async () => {
    fetchPressItems.mockResolvedValueOnce([
      {
        id: 2,
        title: "There is room for everyone!",
        url: "http://www.heavymusic.ru/article/1009/",
        kind: "interview",
        source: "HeavyMusic.ru",
        published_at: "2024-12-12T00:00:00",
      },
    ]);
    render(<Press />);
    await waitFor(() =>
      expect(screen.getByText("There is room for everyone!")).toBeInTheDocument(),
    );
    expect(screen.getByText("press.kinds.interview")).toBeInTheDocument();
    expect(screen.queryByText("interview")).not.toBeInTheDocument();
    expect(screen.getByText(/HeavyMusic\.ru/)).toBeInTheDocument();
    expect(screen.getByText(/2024/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /There is room for everyone!/ })).toHaveAttribute(
      "href",
      "http://www.heavymusic.ru/article/1009/",
    );
  });

  it("renders a homepage press highlight image from item.image_url", async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: "Rel" },
      next_event: null,
      press_items: [
        {
          id: 1,
          title: "Press",
          url: "https://example.com",
          kind: "article",
          source: "VK",
          image_url: "/assets/press/credits-post-1.jpg",
        },
      ],
      featured_media: [],
    });
    fetchMediaList.mockResolvedValueOnce([]);
    render(<Home />);
    await waitFor(() => expect(screen.getByRole("img", { name: "Press" })).toBeInTheDocument());
    const image = screen.getByRole("img", { name: "Press" });
    expect(image).toHaveAttribute("src", "/assets/press/credits-post-1.jpg");
    expect(image).toHaveClass("h-20");
    expect(image).toHaveClass("w-auto");
    expect(image).toHaveClass("object-contain");
    expect(image).not.toHaveClass("object-cover");
    expect(image).not.toHaveClass("w-20");
    expect(image.parentElement).not.toHaveClass("aspect-square");
    expect(screen.getByText("Press")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Press/ })).toHaveAttribute(
      "href",
      "https://example.com",
    );
  });

  it("renders no homepage press highlight image when image_url is missing", async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: "Rel" },
      next_event: null,
      press_items: [
        {
          id: 1,
          title: "Press",
          url: "https://example.com",
          kind: "article",
          source: "VK",
        },
      ],
      featured_media: [],
    });
    fetchMediaList.mockResolvedValueOnce([]);
    render(<Home />);
    await waitFor(() => expect(screen.getByText("Press")).toBeInTheDocument());
    expect(screen.queryByRole("img", { name: "Press" })).not.toBeInTheDocument();
  });

  it("uses an empty alt when a homepage press picture has no title", async () => {
    fetchHomeContent.mockResolvedValueOnce({
      latest_release: { id: 1, title: "Rel" },
      next_event: null,
      press_items: [
        {
          id: 1,
          url: "https://example.com",
          kind: "article",
          source: "VK",
          image_url: "/assets/press/credits-post-1.jpg",
        },
      ],
      featured_media: [],
    });
    fetchMediaList.mockResolvedValueOnce([]);
    render(<Home />);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: /example.com/ })).toBeInTheDocument(),
    );
    const image = screen.getByRole("link", { name: /example.com/ }).querySelector("img");
    expect(image).toHaveAttribute("alt", "");
    expect(image).toHaveClass("object-contain");
  });

  it("loads and renders shows", async () => {
    fetchEvents.mockResolvedValueOnce([{ id: 1, title: "Show", start_at: "2030-01-01T10:00:00" }]);
    render(<Shows />);
    await waitFor(() => expect(fetchEvents).toHaveBeenCalled());
    expect(screen.getByText("Show")).toBeInTheDocument();
  });

  it("says nothing is scheduled when every show is already past", async () => {
    fetchEvents.mockResolvedValueOnce([
      { id: 1, title: "Old show", start_at: "2020-01-01T10:00:00" },
      { id: 2, title: "Newer past show", start_at: "2021-01-01T10:00:00" },
    ]);
    render(<Shows />);
    await waitFor(() => expect(screen.getByText("Old show")).toBeInTheDocument());
    const titles = screen.getAllByText(/show/i).map((node) => node.textContent);
    expect(titles.indexOf("Newer past show")).toBeLessThan(titles.indexOf("Old show"));
    expect(screen.getByText("emptyUpcoming.heading")).toBeInTheDocument();
    expect(screen.queryByText("empty.events")).not.toBeInTheDocument();
    expect(screen.queryByText("empty.pastShows")).not.toBeInTheDocument();
  });

  it("lists the next upcoming show first and the newest past show first", async () => {
    fetchEvents.mockResolvedValueOnce([
      { id: 1, title: "Old show", start_at: "2020-01-01T10:00:00" },
      { id: 3, title: "Later upcoming show", start_at: "2031-01-01T10:00:00" },
      { id: 2, title: "Newer past show", start_at: "2021-01-01T10:00:00" },
      { id: 4, title: "Next upcoming show", start_at: "2030-01-01T10:00:00" },
    ]);
    render(<Shows />);
    await waitFor(() => expect(screen.getByText("Old show")).toBeInTheDocument());
    const titles = screen.getAllByText(/show/i).map((node) => node.textContent);
    expect(titles.indexOf("Next upcoming show")).toBeLessThan(
      titles.indexOf("Later upcoming show"),
    );
    expect(titles.indexOf("Newer past show")).toBeLessThan(titles.indexOf("Old show"));
  });

  it("says there are no past shows when every concert is still upcoming", async () => {
    fetchEvents.mockResolvedValueOnce([
      { id: 1, title: "Next show", start_at: "2030-01-01T10:00:00" },
    ]);
    render(<Shows />);
    await waitFor(() => expect(screen.getByText("Next show")).toBeInTheDocument());
    expect(screen.getByText("empty.pastShows")).toBeInTheDocument();
  });

  it("treats a Saint Petersburg start as past after that Moscow hour", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-19T17:00:00.000Z"));
    fetchEvents.mockResolvedValueOnce([
      { id: 1, title: "Started show", start_at: "2026-12-19T19:00:00" },
      { id: 2, title: "Later show", start_at: "2026-12-19T21:00:00" },
    ]);
    render(<Shows />);
    await waitFor(() => expect(screen.getByText("Started show")).toBeInTheDocument());
    const upcoming = screen.getByRole("heading", { name: "sections.upcomingShows" }).parentElement;
    const past = screen.getByRole("heading", { name: "sections.pastShows" }).parentElement;
    expect(upcoming).toHaveTextContent("Later show");
    expect(upcoming).not.toHaveTextContent("Started show");
    expect(past).toHaveTextContent("Started show");
    expect(past).not.toHaveTextContent("Later show");
  });

  it("loads and renders media", async () => {
    fetchMediaList.mockResolvedValue([{ id: 1, media_type: "photo" }]);
    render(<Media />);
    await waitFor(() => expect(screen.getByText("media:1")).toBeInTheDocument());
    expect(fetchMediaList).toHaveBeenCalledWith({ lang: "en" });
  });

  it("shows each album heading once when later photos of that album are not neighbours", async () => {
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: "photo",
        album_title: "Posters",
        title: "Posters",
        source_id: "457239546",
      },
      {
        id: 2,
        media_type: "photo",
        album_title: "D.E.R.F.",
        title: "D.E.R.F.",
        source_id: "457239542",
      },
      {
        id: 3,
        media_type: "photo",
        album_title: "Community wall photos",
        title: "Community wall photos",
        source_id: "457239540",
      },
      {
        id: 4,
        media_type: "photo",
        album_title: "Posters",
        title: "Posters",
        source_id: "457239080",
      },
      {
        id: 5,
        media_type: "photo",
        album_title: "Community wall photos",
        title: "Community wall photos",
        source_id: "457239019",
      },
    ]);
    render(<Media />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Posters" })).toBeInTheDocument(),
    );
    expect(screen.getAllByRole("heading", { name: "Posters" })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { name: "D.E.R.F." })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { name: "Community wall photos" })).toHaveLength(1);
    expect(screen.getByText("Posters,Posters")).toBeInTheDocument();
    expect(screen.getByText("Community wall photos,Community wall photos")).toBeInTheDocument();
  });

  it("keeps one album heading on the all filter when a video sits between photos of that album", async () => {
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: "photo",
        album_title: "Community wall photos",
        title: "Community wall photos",
        source_id: "457239540",
      },
      {
        id: 2,
        media_type: "video",
        title: "D.E.R.F. - Vollständig (Underground Rock SPB Fest 3, 2026-03-26)",
        source_id: "456239164",
      },
      {
        id: 3,
        media_type: "photo",
        album_title: "Community wall photos",
        title: "Community wall photos",
        source_id: "457239019",
      },
    ]);
    render(<Media />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Community wall photos" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByText("filters.all"));
    expect(screen.getAllByRole("heading", { name: "Community wall photos" })).toHaveLength(1);
    expect(screen.getByText("Community wall photos,Community wall photos")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "2026-03-26 · Underground" })).toBeInTheDocument();
  });

  it("shows the album name the catalogue returned for the page language", async () => {
    fetchMediaList.mockResolvedValueOnce([
      { id: 1, media_type: "photo", title: "Posters", source_id: "457239080" },
    ]);
    render(<Media />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Posters" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Posters" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Афиши" })).not.toBeInTheDocument();
  });

  it("keeps an English album chip when the grouping key matches the catalogue title", async () => {
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: "photo",
        album_title: "Community wall photos",
        title: "Community wall photos",
        source_id: "457239019",
      },
    ]);
    render(<Media />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Community wall photos" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Community wall photos" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Фотографии стены сообщества" }),
    ).not.toBeInTheDocument();
  });

  it("drops the photo cards when the video filter is selected", async () => {
    fetchMediaList.mockResolvedValueOnce([
      { id: 1, media_type: "photo", title: "Community wall photos", source_id: "457239546" },
      { id: 2, media_type: "video", title: "Newest concert video", source_id: "9" },
    ]);
    render(<Media />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Community wall photos" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByText("filters.videos"));
    expect(
      screen.queryByRole("heading", { name: "Community wall photos" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Newest concert video" })).toBeInTheDocument();
  });

  it.each([
    [
      "filters.photos",
      "empty.photos",
      "filters.videos",
      "Newest concert video",
      [{ id: 2, media_type: "video", title: "Newest concert video", source_id: "9" }],
    ],
    [
      "filters.videos",
      "empty.videos",
      "filters.photos",
      "Community wall photos",
      [{ id: 1, media_type: "photo", title: "Community wall photos", source_id: "457239546" }],
    ],
    [
      "filters.audio",
      "empty.audio",
      "filters.photos",
      "Community wall photos",
      [
        { id: 1, media_type: "photo", title: "Community wall photos", source_id: "457239546" },
        { id: 2, media_type: "video", title: "Newest concert video", source_id: "9" },
      ],
    ],
  ])(
    "names the empty %s filter instead of the whole catalog",
    async (filterLabel, emptyKey, neighbourFilter, neighbourTitle, items) => {
      fetchMediaList.mockResolvedValueOnce(items);
      render(<Media />);
      await waitFor(() => expect(fetchMediaList).toHaveBeenCalled());
      await waitFor(() => expect(screen.queryByText("status.loading")).not.toBeInTheDocument());
      fireEvent.click(screen.getByText(filterLabel));
      expect(screen.getByText(emptyKey)).toBeInTheDocument();
      expect(screen.queryByText("empty.media")).not.toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: neighbourTitle })).not.toBeInTheDocument();
      fireEvent.click(screen.getByText(neighbourFilter));
      expect(screen.getByRole("heading", { name: neighbourTitle })).toBeInTheDocument();
      expect(screen.queryByText(emptyKey)).not.toBeInTheDocument();
    },
  );

  it("keeps the catalog-empty sentence on the all filter", async () => {
    fetchMediaList.mockResolvedValueOnce([]);
    render(<Media />);
    await waitFor(() => expect(screen.queryByText("status.loading")).not.toBeInTheDocument());
    expect(screen.getByText("empty.photos")).toBeInTheDocument();
    fireEvent.click(screen.getByText("filters.audio"));
    expect(screen.getByText("empty.audio")).toBeInTheDocument();
    expect(screen.queryByText("empty.media")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("filters.all"));
    expect(screen.getByText("empty.media")).toBeInTheDocument();
    expect(screen.queryByText("empty.audio")).not.toBeInTheDocument();
    expect(screen.queryByText("empty.photos")).not.toBeInTheDocument();
  });

  it("does not call a loading media catalog empty", () => {
    fetchMediaList.mockReturnValueOnce(new Promise(() => {}));
    render(<Media />);
    expect(screen.getByText("status.loading")).toBeInTheDocument();
    expect(screen.queryByText("empty.media")).not.toBeInTheDocument();
    expect(screen.queryByText("empty.photos")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("filters.audio"));
    expect(screen.getByText("status.loading")).toBeInTheDocument();
    expect(screen.queryByText("empty.audio")).not.toBeInTheDocument();
  });

  it("groups concert videos by night and by song instead of one album per clip", async () => {
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: "video",
        title: "D.E.R.F. - Вампир (Underground Metal Fest 2026-11-15)",
        source_id: "456239185",
      },
      {
        id: 2,
        media_type: "video",
        title: "D.E.R.F. - Ловец (Underground Metal Fest 2026-11-15)",
        source_id: "456239187",
      },
      {
        id: 3,
        media_type: "video",
        title: "D.E.R.F. - Вампир, Jam Fest, Money Honey Concert Hall, St. Petersburg, 2026-01-25",
        source_id: "456239158",
      },
    ]);
    render(<Media />);
    await waitFor(() => expect(fetchMediaList).toHaveBeenCalled());
    fireEvent.click(screen.getByText("filters.videos"));
    expect(screen.getByRole("heading", { name: "2026-11-15 · Underground" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "2026-01-25 · Jam Fest" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "D.E.R.F. - Вампир (Underground Metal Fest 2026-11-15)",
      }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("filters.bySong"));
    expect(screen.getByRole("heading", { name: "Вампир" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ловец" })).toBeInTheDocument();
  });

  it("does not call a loading catalog empty", () => {
    fetchReleases.mockReturnValueOnce(new Promise(() => {}));
    fetchSongs.mockReturnValueOnce(new Promise(() => {}));
    render(<Music />);
    expect(screen.getAllByText("status.loading").length).toBeGreaterThan(0);
    expect(screen.queryByText("empty.releases")).not.toBeInTheDocument();
  });

  it("says the catalog could not be loaded", async () => {
    fetchPressItems.mockRejectedValueOnce(new Error("offline"));
    render(<Press />);
    await waitFor(() => expect(screen.getByText("status.failed")).toBeInTheDocument());
    expect(screen.queryByText("empty.press")).not.toBeInTheDocument();
  });
});

function metaDescription() {
  return document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
}

describe("public page meta descriptions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchSongs.mockResolvedValue([]);
    fetchHomeContent.mockResolvedValue({});
    fetchMediaList.mockResolvedValue([]);
    fetchReleases.mockResolvedValue([]);
    fetchEvents.mockResolvedValue([]);
    fetchPressItems.mockResolvedValue([]);
    for (const node of document.querySelectorAll('meta[name="description"]')) {
      node.remove();
    }
  });

  it.each([
    [Home, "meta.pages.home"],
    [Music, "meta.pages.music"],
    [Shows, "meta.pages.shows"],
    [Media, "meta.pages.media"],
    [Press, "meta.pages.press"],
  ])("sets a page-specific description on the catalogue page", (Page, key) => {
    render(<Page />);
    expect(metaDescription()).toBe(key);
  });
});
