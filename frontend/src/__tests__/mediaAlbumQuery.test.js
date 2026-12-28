import { render, screen, waitFor } from "@testing-library/react";

import { fetchMediaList } from "../lib/contentApi";
import Media from "../pages/media";

const routerState = {
  locale: "ru",
  isReady: true,
  query: {},
  asPath: "/media",
};

jest.mock("next/router", () => ({
  useRouter: () => routerState,
}));

jest.mock("next-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: "ru" } }),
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

const jamfestAlbum = "album:D.E.R.F. at JamFest 2025-10-26";

const photos = [
  {
    id: 1,
    media_type: "photo",
    album_title: "D.E.R.F. at JamFest 2025-10-26",
    title: "D.E.R.F. на JamFest 2025-10-26",
    source_id: "457239019",
  },
  {
    id: 2,
    media_type: "photo",
    album_title: "Posters",
    title: "Афиши",
    source_id: "457239546",
  },
];

describe("media album query", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    routerState.locale = "ru";
    routerState.isReady = true;
    routerState.query = {};
    routerState.asPath = "/media";
    fetchMediaList.mockResolvedValue(photos);
  });

  it("filters the gallery to the album named in the query", async () => {
    routerState.query = { album: jamfestAlbum };
    routerState.asPath = `/media?album=${encodeURIComponent(jamfestAlbum)}`;
    render(<Media />);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "D.E.R.F. на JamFest 2025-10-26" }),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByRole("heading", { name: "Афиши" })).not.toBeInTheDocument();
  });

  it("shows the full gallery after the album query leaves the media URL", async () => {
    routerState.query = { album: jamfestAlbum };
    routerState.asPath = `/media?album=${encodeURIComponent(jamfestAlbum)}`;
    const { rerender } = render(<Media />);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "D.E.R.F. на JamFest 2025-10-26" }),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByRole("heading", { name: "Афиши" })).not.toBeInTheDocument();

    routerState.query = {};
    routerState.asPath = "/media";
    rerender(<Media />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Афиши" })).toBeInTheDocument());
    expect(
      screen.getByRole("heading", { name: "D.E.R.F. на JamFest 2025-10-26" }),
    ).toBeInTheDocument();
  });
});
