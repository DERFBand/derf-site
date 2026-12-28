import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { fetchMediaList } from "../lib/contentApi";
import Media from "../pages/media";

const mockCatalog = { language: "ru" };

jest.mock("next/router", () => ({
  useRouter: () => ({ locale: mockCatalog.language, isReady: true, query: {} }),
}));

jest.mock("next-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: mockCatalog }),
}));

jest.mock("../context/SiteSettingsContext", () => ({
  useSiteSettings: () => ({ siteName: "D.E.R.F." }),
}));

jest.mock("../components/MediaGrid", () => {
  function MockMediaGrid({ items }) {
    return <div>{items.map((item) => item.title || `media:${item.id}`).join(",")}</div>;
  }
  return MockMediaGrid;
});

jest.mock("../lib/contentApi", () => ({
  fetchMediaList: jest.fn(),
}));

const ALBUMS = {
  ru: [
    ["Community wall photos", "Фотографии стены сообщества", "457239019"],
    ["D.E.R.F. at JamFest 2025-10-26", "D.E.R.F. на JamFest 2025-10-26", "457239447"],
    ["Musicians of D.E.R.F.", "Музыканты группы D.E.R.F.", "457239078"],
    ["Posters", "Афиши", "457239546"],
    ["Logo pictures", "Изображения логотипа", "457239001"],
  ],
  de: [
    ["Community wall photos", "Fotos der Community-Pinnwand", "457239019"],
    ["D.E.R.F. at JamFest 2025-10-26", "D.E.R.F. beim JamFest 2025-10-26", "457239447"],
    ["Musicians of D.E.R.F.", "Musiker der Band D.E.R.F.", "457239078"],
    ["Posters", "Plakate", "457239546"],
    ["Logo pictures", "Logo-Bilder", "457239001"],
  ],
  fr: [
    ["Community wall photos", "Photos du mur de la communauté", "457239019"],
    ["D.E.R.F. at JamFest 2025-10-26", "D.E.R.F. au JamFest 2025-10-26", "457239447"],
    ["Musicians of D.E.R.F.", "Musiciens du groupe D.E.R.F.", "457239078"],
    ["Posters", "Affiches", "457239546"],
    ["Logo pictures", "Images du logo", "457239001"],
  ],
};

const PREMIERE = {
  ru: "Премьерный концерт",
  de: "Premierenkonzert",
  fr: "Concert inaugural",
};

const LOCALIZED_VIDEO_CARDS = {
  ru: {
    jam: "D.E.R.F. - Вампир, Jam Fest, Концертный зал Money Honey, Санкт-Петербург, 2026-01-25",
    premiere: "D.E.R.F. - Save your life - Премьерный концерт, Санкт-Петербург, 2024-02-01",
    hall: /Концертный зал Money Honey, Санкт-Петербург/,
    premiereTitle: /Премьерный концерт, Санкт-Петербург/,
  },
  de: {
    jam: "D.E.R.F. - Вампир, Jam Fest, Konzerthalle Money Honey, Sankt Petersburg, 2026-01-25",
    premiere: "D.E.R.F. - Save your life - Premierenkonzert, Sankt Petersburg, 2024-02-01",
    hall: /Konzerthalle Money Honey, Sankt Petersburg/,
    premiereTitle: /Premierenkonzert, Sankt Petersburg/,
  },
  fr: {
    jam: "D.E.R.F. - Вампир, Jam Fest, Salle de concert Money Honey, Saint-Pétersbourg, 2026-01-25",
    premiere: "D.E.R.F. - Save your life - Concert inaugural, Saint-Pétersbourg, 2024-02-01",
    hall: /Salle de concert Money Honey, Saint-Pétersbourg/,
    premiereTitle: /Concert inaugural, Saint-Pétersbourg/,
  },
};

function albumByEnglishTitle(lang, englishTitle) {
  return ALBUMS[lang].find(([albumTitle]) => albumTitle === englishTitle);
}

function buildAlbumItems(lang) {
  return ALBUMS[lang].map(([albumTitle, title, sourceId], index) => ({
    id: index + 1,
    media_type: "photo",
    album_title: albumTitle,
    title,
    source_id: sourceId,
  }));
}

describe.each(["ru", "de", "fr"])("media filters on /%s", (lang) => {
  beforeEach(() => {
    mockCatalog.language = lang;
    jest.clearAllMocks();
  });

  it("shows album chips that match the section headings", async () => {
    fetchMediaList.mockResolvedValueOnce(buildAlbumItems(lang));
    render(<Media />);
    await waitFor(() => expect(screen.queryByText("status.loading")).not.toBeInTheDocument());
    expect(fetchMediaList).toHaveBeenCalledWith({ lang });
    for (const [albumTitle, title] of ALBUMS[lang]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: title })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: albumTitle })).not.toBeInTheDocument();
    }
    const [, postersTitle] = albumByEnglishTitle(lang, "Posters");
    const [, wallTitle] = albumByEnglishTitle(lang, "Community wall photos");
    fireEvent.click(screen.getByRole("button", { name: postersTitle }));
    expect(screen.getByRole("heading", { name: postersTitle })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: wallTitle })).not.toBeInTheDocument();
  });

  it("shows each album heading once when later photos of that album are not neighbours", async () => {
    const [postersAlbum, postersTitle] = albumByEnglishTitle(lang, "Posters");
    const [wallAlbum, wallTitle] = albumByEnglishTitle(lang, "Community wall photos");
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: "photo",
        album_title: postersAlbum,
        title: postersTitle,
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
        album_title: wallAlbum,
        title: wallTitle,
        source_id: "457239540",
      },
      {
        id: 4,
        media_type: "photo",
        album_title: postersAlbum,
        title: postersTitle,
        source_id: "457239080",
      },
      {
        id: 5,
        media_type: "photo",
        album_title: wallAlbum,
        title: wallTitle,
        source_id: "457239019",
      },
    ]);
    render(<Media />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: postersTitle })).toBeInTheDocument(),
    );
    expect(screen.getAllByRole("heading", { name: postersTitle })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { name: "D.E.R.F." })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { name: wallTitle })).toHaveLength(1);
    expect(screen.getByText(`${postersTitle},${postersTitle}`)).toBeInTheDocument();
    expect(screen.getByText(`${wallTitle},${wallTitle}`)).toBeInTheDocument();
  });

  it("keeps one album heading on the all filter when a video sits between photos of that album", async () => {
    const [wallAlbum, wallTitle] = albumByEnglishTitle(lang, "Community wall photos");
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: "photo",
        album_title: wallAlbum,
        title: wallTitle,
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
        album_title: wallAlbum,
        title: wallTitle,
        source_id: "457239019",
      },
    ]);
    render(<Media />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: wallTitle })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByText("filters.all"));
    expect(screen.getAllByRole("heading", { name: wallTitle })).toHaveLength(1);
    expect(screen.getByText(`${wallTitle},${wallTitle}`)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "2026-03-26 · Underground" })).toBeInTheDocument();
  });

  it("shows a premiere concert chip beside the other concert chips", async () => {
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 3,
        media_type: "video",
        title: "D.E.R.F. - Save your life - Premiere Concert, St. Petersburg, 2024-02-01",
        source_id: "456239031",
      },
      {
        id: 4,
        media_type: "video",
        title: "D.E.R.F. - Das Licht (СПб, ГаражСарай, 13.07.2025)",
        source_id: "456239115",
      },
    ]);
    render(<Media />);
    await waitFor(() => expect(screen.queryByText("status.loading")).not.toBeInTheDocument());
    fireEvent.click(screen.getByText("filters.videos"));
    const premiereChip = `2024-02-01 · ${PREMIERE[lang]}`;
    expect(screen.getByRole("button", { name: premiereChip })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: premiereChip })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "2025-07-13 · ГаражСарай" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "2024-02-01 · Premiere Concert" }),
    ).not.toBeInTheDocument();
  });

  it("shows localized venue names on video cards and still groups by the published title", async () => {
    const cards = LOCALIZED_VIDEO_CARDS[lang];
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 6,
        media_type: "video",
        album_title:
          "D.E.R.F. - Вампир, Jam Fest, Money Honey Concert Hall, St. Petersburg, 2026-01-25",
        title: cards.jam,
        source_id: "456239158",
      },
      {
        id: 7,
        media_type: "video",
        album_title: "D.E.R.F. - Save your life - Premiere Concert, St. Petersburg, 2024-02-01",
        title: cards.premiere,
        source_id: "456239031",
      },
    ]);
    render(<Media />);
    await waitFor(() => expect(screen.queryByText("status.loading")).not.toBeInTheDocument());
    fireEvent.click(screen.getByText("filters.videos"));
    expect(screen.getByText(cards.hall)).toBeInTheDocument();
    expect(screen.getByText(cards.premiereTitle)).toBeInTheDocument();
    expect(screen.queryByText(/Money Honey Concert Hall/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Premiere Concert/)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "2026-01-25 · Jam Fest" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: `2024-02-01 · ${PREMIERE[lang]}` }),
    ).toBeInTheDocument();
  });

  it("keeps album chips on the all filter", async () => {
    const [wallAlbumTitle, wallTitle, wallSourceId] = albumByEnglishTitle(
      lang,
      "Community wall photos",
    );
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: "photo",
        album_title: wallAlbumTitle,
        title: wallTitle,
        source_id: wallSourceId,
      },
      {
        id: 5,
        media_type: "video",
        title: "D.E.R.F. - Das Licht (СПб, ГаражСарай, 13.07.2025)",
        source_id: "456239115",
      },
    ]);
    render(<Media />);
    await waitFor(() => expect(screen.queryByText("status.loading")).not.toBeInTheDocument());
    fireEvent.click(screen.getByText("filters.all"));
    expect(screen.getByRole("button", { name: wallTitle })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: wallAlbumTitle })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: wallTitle }));
    expect(screen.getByRole("heading", { name: wallTitle })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "2025-07-13 · ГаражСарай" }),
    ).not.toBeInTheDocument();
  });
});
