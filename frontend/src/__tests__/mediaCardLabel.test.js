import { mediaCardCaption, mediaCardLabel } from "../lib/mediaCardLabel";

const t = (key) => (key === "media.gigPoster" ? "Gig poster" : key);

describe("mediaCardLabel", () => {
  it("prefers a specific catalogue title over the posters album name", () => {
    const label = mediaCardLabel(
      {
        title: "D.E.R.F. at JamFest, 26 October 2025",
        caption: "D.E.R.F. at JamFest, 26 October 2025",
        album_title: "D.E.R.F. at JamFest 2025-10-26",
      },
      { t, locale: "en-GB" },
    );
    expect(label).toBe("D.E.R.F. at JamFest, 26 October 2025");
  });

  it("composes a dated band label when the row only carries the band name", () => {
    const label = mediaCardLabel(
      {
        title: "D.E.R.F.",
        caption: "D.E.R.F.",
        album_title: "D.E.R.F.",
        source_id: "457239511",
      },
      { t, locale: "en-GB" },
    );
    expect(label).toContain("D.E.R.F.");
    expect(label).toContain("2026");
  });

  it("names a poster card after the linked concert when the album label is generic", () => {
    const label = mediaCardLabel(
      {
        media_type: "photo",
        title: "Posters",
        caption: "Posters",
        album_title: "Posters",
        source_id: "457239508",
      },
      { t, locale: "en-GB" },
    );
    expect(label).toBe("D.E.R.F. at Wolfram Fest");
  });

  it("uses generated concert titles for verified VK poster ids", () => {
    const label = mediaCardLabel(
      {
        title: "Афиши",
        album_title: "Posters",
        source_id: "457239023",
      },
      { t, locale: "ru-RU" },
    );
    expect(label).toContain("ГаражСарае");
  });

  it("uses a slug-based title for descriptive catalogue files", () => {
    const label = mediaCardLabel(
      {
        title: "Posters",
        album_title: "Posters",
        url: "/assets/gallery/photos/underground-metal-fest-xii.jpg",
      },
      { t, locale: "en-GB" },
    );
    expect(label).toBe("Underground Metal Fest Xii");
  });

  it("hides a duplicate generic caption under the card title", () => {
    const label = mediaCardLabel(
      {
        title: "Posters",
        caption: "Posters",
        source_id: "457239546",
      },
      { t, locale: "en-GB" },
    );
    expect(mediaCardCaption({ caption: "Posters" }, label)).toBe("");
  });
});
