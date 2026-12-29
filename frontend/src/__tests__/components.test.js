jest.mock("next-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: "en" } }),
}));

jest.mock("next/router", () => ({
  useRouter: () => ({
    locale: "en-GB",
    pathname: "/music",
    asPath: "/music",
    push: jest.fn(),
  }),
}));

jest.mock("../context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

import fs from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";

import EventCard from "../components/EventCard";
import Header from "../components/Header";
import Hero from "../components/Hero";
import MediaGrid from "../components/MediaGrid";
import PressPicture from "../components/PressPicture";
import ReleaseCover from "../components/ReleaseCover";
import ShowImage from "../components/ShowImage";
import SongStill from "../components/SongStill";
import { useAuth } from "../context/AuthContext";
import { HERO_CARD_PHOTO_URL } from "../lib/heroPhoto";

function jpegPixelSize(filePath) {
  const bytes = fs.readFileSync(filePath);
  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      break;
    }
    const marker = bytes[offset + 1];
    const length = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: bytes.readUInt16BE(offset + 5),
        width: bytes.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + length;
  }
  throw new Error(`Could not read JPEG size from ${filePath}`);
}

function frameAspectRatio(frame) {
  const match = frame.className.match(/aspect-\[(\d+)\/(\d+)\]/);
  expect(match).toBeTruthy();
  return Number(match[1]) / Number(match[2]);
}

describe("components", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ user: null, logout: jest.fn(), loading: false });
    document.documentElement.style.removeProperty("--header-height");
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("renders EventCard with actions", () => {
    render(
      <EventCard
        event={{
          title: "Show",
          venue: "Club",
          city: "City",
          start_at: "2030-01-01T10:00:00",
          ticket_url: "https://ticket",
          source_url: "https://source",
        }}
      />,
    );
    expect(screen.getByText("Show")).toBeInTheDocument();
    expect(screen.getByText("actions.tickets")).toBeInTheDocument();
    expect(screen.getByText("actions.source")).toBeInTheDocument();
    expect(screen.queryByText("shows.cancelled")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    const dateNode = screen.getByText(/2030/);
    expect(dateNode.className).not.toMatch(/uppercase/);
  });

  it("opens an upcoming concert from the card", () => {
    render(
      <EventCard
        event={{
          id: 18,
          title: "Fresh fest",
          venue: "Club",
          city: "City",
          start_at: "2030-01-01T10:00:00",
          ticket_url: "https://ticket",
        }}
      />,
    );
    expect(screen.getByRole("link", { name: /Fresh fest/ })).toHaveAttribute("href", "/shows/18");
    expect(screen.getByRole("link", { name: "actions.tickets" })).toHaveAttribute(
      "href",
      "https://ticket",
    );
  });

  it("links URLs inside the concert description", () => {
    render(
      <EventCard
        event={{
          title: "GarazhSaray",
          venue: "GarazhSaray",
          city: "Saint Petersburg",
          start_at: "2024-02-01T19:00:00",
          description: "Live recording: https://www.youtube.com/watch?v=m2gLL2wddSQ",
        }}
      />,
    );
    expect(
      screen.getByRole("link", { name: "https://www.youtube.com/watch?v=m2gLL2wddSQ" }),
    ).toHaveAttribute("href", "https://www.youtube.com/watch?v=m2gLL2wddSQ");
  });

  it("opens a past concert from the card", () => {
    render(
      <EventCard
        event={{
          id: 13,
          title: "D.E.R.F. на «Свежесть Фест», день 1",
          venue: "Fish Fabrique Craft & Music Bar",
          city: "Saint Petersburg",
          start_at: "2026-12-19T19:00:00",
          image_url: "/assets/gallery/photos/457239546.jpg",
          source_url: "https://source",
        }}
      />,
    );
    expect(
      screen
        .getAllByRole("link", { name: /Свежесть Фест/ })
        .map((node) => node.getAttribute("href")),
    ).toEqual(["/shows/13", "/shows/13"]);
    expect(
      screen.getByRole("img", { name: "D.E.R.F. на «Свежесть Фест», день 1" }).closest("a"),
    ).toHaveAttribute("href", "/shows/13");
    expect(screen.getByRole("link", { name: "actions.source" })).toHaveAttribute(
      "href",
      "https://source",
    );
  });

  it("does not invent a show page when the concert has no id", () => {
    render(
      <EventCard
        event={{
          title: "Show",
          venue: "Club",
          city: "City",
          start_at: "2030-01-01T10:00:00",
        }}
      />,
    );
    expect(screen.queryByRole("link", { name: /Show/ })).not.toBeInTheDocument();
  });

  it("hides tickets on a concert that has already started", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-19T17:00:00.000Z"));
    render(
      <EventCard
        event={{
          title: "D.E.R.F. на «Свежесть Фест», день 1",
          venue: "Fish Fabrique Craft & Music Bar",
          city: "Saint Petersburg",
          start_at: "2026-12-19T19:00:00",
          ticket_url: "https://vk.cc/d0pF1t",
          source_url: "https://source",
        }}
      />,
    );
    expect(screen.getByText("D.E.R.F. на «Свежесть Фест», день 1")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "actions.tickets" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "actions.source" })).toHaveAttribute(
      "href",
      "https://source",
    );
  });

  it("renders the concert image when the event has image_url", () => {
    render(
      <EventCard
        event={{
          title: "Jamfest",
          venue: "Club",
          city: "City",
          start_at: "2030-01-01T10:00:00",
          image_url: "/assets/gallery/videos/vk-456239191.jpg",
          ticket_url: "https://ticket",
          source_url: "https://source",
        }}
      />,
    );
    const image = screen.getByRole("img");
    expect(image).toHaveAttribute("src", "/assets/gallery/videos/vk-456239191.jpg");
    expect(image).toHaveAttribute("alt", "Jamfest");
    expect(image).toHaveClass("object-contain");
    expect(image).not.toHaveClass("object-cover");
    expect(image.className).not.toMatch(/\bh-40\b|\bh-28\b|\bw-40\b/);
    expect(screen.getByText("Jamfest")).toBeInTheDocument();
    expect(screen.getByText("actions.tickets")).toBeInTheDocument();
    expect(screen.getByText("actions.source")).toBeInTheDocument();
  });

  it("keeps a square concert poster fully visible on the card", () => {
    render(
      <EventCard
        event={{
          title: "Свежесть Фест",
          venue: "Fish Fabrique Craft & Music Bar",
          city: "Saint Petersburg",
          start_at: "2030-01-01T10:00:00",
          image_url: "/assets/gallery/photos/457239546.jpg",
        }}
      />,
    );
    const image = screen.getByRole("img", { name: "Свежесть Фест" });
    expect(image).toHaveAttribute("src", "/assets/gallery/photos/457239546.jpg");
    expect(image).toHaveClass("object-contain");
    expect(image).not.toHaveClass("object-cover");
  });

  it.each([
    ["portrait poster", "/assets/gallery/photos/underground-metal-fest-xii.jpg"],
    ["tall portrait poster", "/assets/gallery/photos/457239503.jpg"],
    ["square flyer", "/assets/gallery/photos/457239546.jpg"],
    ["video still", "/assets/gallery/videos/vk-456239191.jpg"],
  ])("places a %s in the shared concert thumbnail frame", (_kind, image_url) => {
    render(
      <EventCard
        event={{
          title: "Show",
          venue: "Club",
          city: "City",
          start_at: "2030-01-01T10:00:00",
          image_url,
        }}
      />,
    );
    const image = screen.getByRole("img", { name: "Show" });
    const frame = image.closest(".aspect-\\[3\\/4\\]") || image.parentElement;
    expect(image).toHaveAttribute("src", image_url);
    expect(image).toHaveClass("object-contain");
    expect(image).toHaveClass("h-full");
    expect(image).toHaveClass("w-full");
    expect(image).not.toHaveClass("object-cover");
    expect(frame).toHaveClass("aspect-[3/4]");
    expect(frame).toHaveClass("w-full");
    expect(frame).toHaveClass("md:w-48");
    expect(frameAspectRatio(frame)).toBeCloseTo(3 / 4);
  });

  it("marks a cancelled concert on the event card", () => {
    render(
      <EventCard
        event={{
          title: "Show",
          venue: "Club",
          city: "City",
          start_at: "2030-01-01T10:00:00",
          is_cancelled: true,
        }}
      />,
    );
    const cancelled = screen.getByText("shows.cancelled");
    expect(cancelled).toBeInTheDocument();
    expect(cancelled.className).not.toMatch(/uppercase/);
  });

  it("writes the concert date in the card language", () => {
    const event = {
      title: "Show",
      venue: "Club",
      city: "City",
      start_at: "2024-02-01T19:00:00",
    };
    const { rerender } = render(<EventCard event={event} locale="en-GB" />);
    expect(screen.getByText("1 February 2024 at 19:00")).toBeInTheDocument();
    rerender(<EventCard event={event} locale="ru" />);
    expect(screen.getByText("1 февраля 2024 г. в 19:00")).toBeInTheDocument();
  });

  it("renders MediaGrid list and null on empty", () => {
    const { rerender } = render(
      <MediaGrid items={[{ id: 1, url: "https://m", media_type: "photo" }]} />,
    );
    expect(screen.getByRole("button")).toBeInTheDocument();
    rerender(<MediaGrid items={[]} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("falls back to the translated media label when an item has no title", () => {
    render(<MediaGrid items={[{ id: 1, url: "https://m", media_type: "photo" }]} />);
    expect(screen.getByText("fallback.media")).toBeInTheDocument();
    expect(screen.queryByText("Media")).not.toBeInTheDocument();
  });

  it("renders a video credit without treating the watch URL as an image", () => {
    render(
      <MediaGrid
        items={[
          {
            id: 2,
            url: "https://vkvideo.ru/video-211531138_456239124",
            media_type: "video",
            title: "D.E.R.F. - Schmerz (24.08.2025, Money Honey)",
            caption:
              "Money Honey, 24 August 2025. Filmed by Pavel Fominenko, mixed by Viktor Levchenko.",
          },
        ]}
      />,
    );
    expect(screen.getByRole("button")).toBeInTheDocument();
    expect(screen.getByText(/Pavel Fominenko/)).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("plays an embeddable video on the page when its card is chosen", () => {
    render(
      <MediaGrid
        items={[
          {
            id: 4,
            media_type: "video",
            url: "https://vkvideo.ru/video-211531138_456239191",
            thumbnail_url: "/assets/gallery/videos/vk-456239191.jpg",
            title: "Time of Requital",
          },
        ]}
      />,
    );
    expect(screen.getByRole("img")).toHaveAttribute(
      "src",
      "/assets/gallery/videos/vk-456239191.jpg",
    );
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByTitle("Time of Requital")).toHaveAttribute(
      "src",
      "https://vk.com/video_ext.php?oid=-211531138&id=456239191&hd=2",
    );
  });

  it("points an uploaded photo at the API host that stores the file", () => {
    render(
      <MediaGrid
        items={[
          {
            id: 3,
            media_type: "photo",
            url: "/media/uploaded.jpg",
            thumbnail_url: "/media/uploaded-thumb.jpg",
            title: "Uploaded",
          },
        ]}
      />,
    );
    expect(screen.getByRole("img")).toHaveAttribute(
      "src",
      "http://localhost:8000/media/uploaded-thumb.jpg",
    );
    fireEvent.click(screen.getByRole("button", { name: /Uploaded/ }));
    expect(screen.getByRole("dialog", { name: "Uploaded" }).querySelector("img")).toHaveAttribute(
      "src",
      "http://localhost:8000/media/uploaded.jpg",
    );
  });

  it("opens a photo on the gallery page and closes back to the cards", () => {
    render(
      <MediaGrid
        items={[
          {
            id: 1,
            media_type: "photo",
            url: "/assets/gallery/photos/457239546.jpg",
            title: "Posters",
            caption: "Posters",
            album_title: "Posters",
            source_id: "457239546",
          },
        ]}
      />,
    );
    const posterLabel = "D.E.R.F. at Свежесть Фест, day 1";
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: posterLabel }));
    const view = screen.getByRole("dialog", { name: posterLabel });
    expect(view.querySelector("img")).toHaveAttribute(
      "src",
      "/assets/gallery/photos/457239546.jpg",
    );
    fireEvent.click(screen.getByRole("button", { name: "actions.closePhoto" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: posterLabel })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: posterLabel }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: posterLabel }));
    fireEvent.click(screen.getByRole("dialog", { name: posterLabel }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps a video that cannot play on the site as an outbound link", () => {
    render(
      <MediaGrid
        items={[
          {
            id: 8,
            media_type: "video",
            url: "https://example.com/watch/clip",
            title: "External clip",
          },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: /External clip/ })).toHaveAttribute(
      "href",
      "https://example.com/watch/clip",
    );
    expect(screen.getByRole("link", { name: /External clip/ })).toHaveAttribute("target", "_blank");
  });

  it.each([
    ["portrait", "https://m/portrait.jpg"],
    ["landscape", "https://m/landscape.jpg"],
  ])(
    "shows the full %s gallery photograph in a shared frame without cropping",
    (_orientation, url) => {
      render(<MediaGrid items={[{ id: 1, url, media_type: "photo", title: "Show photo" }]} />);
      const image = screen.getByRole("img");
      expect(image).toHaveAttribute("src", url);
      expect(image).toHaveClass("h-full");
      expect(image).toHaveClass("w-full");
      expect(image).toHaveClass("object-contain");
      expect(image).not.toHaveClass("h-auto");
      expect(image).not.toHaveClass("object-cover");
      expect(image.parentElement).toHaveClass("aspect-[4/3]");
      expect(image.parentElement).toHaveClass("overflow-hidden");
    },
  );

  it("keeps a framed placeholder when a gallery card has no photograph", () => {
    render(
      <MediaGrid
        items={[
          {
            id: 2,
            url: "https://vkvideo.ru/video-211531138_456239124",
            media_type: "video",
            title: "Concert video",
          },
        ]}
      />,
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    const frame = screen.getByRole("button").firstElementChild;
    expect(frame).toHaveClass("aspect-[4/3]");
    expect(frame.firstElementChild).toHaveClass("h-full");
    expect(frame.firstElementChild).toHaveClass("w-full");
  });

  it("prints a matching album caption only once under the photograph", () => {
    render(
      <MediaGrid
        items={[
          {
            id: 1,
            url: "/assets/gallery/photos/457239546.jpg",
            media_type: "photo",
            title: "Posters",
            caption: "Posters",
            album_title: "Posters",
            source_id: "457239546",
          },
        ]}
      />,
    );
    expect(screen.getAllByText("D.E.R.F. at Свежесть Фест, day 1")).toHaveLength(1);
  });

  it("renders Hero primary sections", () => {
    render(
      <Hero
        latestRelease={{ title: "Rel" }}
        nextEvent={{ id: 1, title: "Gig", start_at: "2030-01-01T19:00:00" }}
      />,
    );
    const heading = screen.getByRole("heading", { name: "brand" });
    expect(heading).toBeInTheDocument();
    expect(heading).toHaveClass("tracking-[0.18em]");
    expect(screen.getByRole("link", { name: "hero.primaryCta" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "hero.secondaryCta" })).toHaveAttribute(
      "href",
      "/shows",
    );
    expect(screen.getByText("sections.latestRelease")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Rel" })).toBeInTheDocument();
    expect(screen.getByText("sections.nextShow")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gig" })).toBeInTheDocument();
  });

  it("keeps Listen on the site when the latest release has a Band.link URL", () => {
    const onListen = jest.fn();
    render(
      <Hero
        latestRelease={{ title: "Rel", external_url: "https://band.link/UXd3W" }}
        onListen={onListen}
      />,
    );
    expect(screen.queryByRole("link", { name: "hero.primaryCta" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "hero.primaryCta" }));
    expect(onListen).toHaveBeenCalledTimes(1);
  });

  it("does not send Listen to Band.link when the homepage has not attached a player", () => {
    render(<Hero latestRelease={{ title: "Rel", external_url: "https://band.link/UXd3W" }} />);
    expect(screen.getByRole("link", { name: "actions.streaming" })).toHaveAttribute(
      "href",
      "https://band.link/UXd3W",
    );
    expect(screen.getByRole("link", { name: "hero.primaryCta" })).toHaveAttribute("href", "/music");
  });

  it("names the next concert in the hero and links to its page", () => {
    render(
      <Hero
        latestRelease={{ title: "Rel" }}
        nextEvent={{
          id: 7,
          title: "Underground Metal Fest XII",
          venue: "Ионотека",
          city: "Moscow",
          start_at: "2026-12-30T19:00:00",
          description:
            "Entry is 500 RUB, or 400 RUB for people subscribed to Underground Rock SPB.",
        }}
      />,
    );
    expect(screen.getByText("sections.nextShow")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Underground Metal Fest XII" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Underground Metal Fest XII" })).toHaveAttribute(
      "href",
      "/shows/7",
    );
    expect(screen.getByText("Ионотека · Moscow")).toBeInTheDocument();
    expect(screen.getByText("30 December 2026 at 19:00")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Entry is 500 RUB, or 400 RUB for people subscribed to Underground Rock SPB.",
      ),
    ).toBeInTheDocument();
  });

  it("shows the nearest upcoming gigs as matching full show cards", () => {
    render(
      <Hero
        upcomingEvents={[
          {
            id: 1,
            title: "New Year Gig",
            start_at: "2026-12-27T20:00:00",
            image_url: "/assets/gallery/photos/new-year.jpg",
          },
          {
            id: 7,
            title: "Underground Metal Fest XII",
            start_at: "2026-12-30T19:00:00",
            venue: "Ионотека",
            city: "Moscow",
            image_url: "/assets/gallery/photos/umf.jpg",
          },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "New Year Gig" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Underground Metal Fest XII" })).toBeInTheDocument();
    expect(screen.getByText("sections.nextShow")).toBeInTheDocument();
    expect(screen.getByText("sections.upcomingShows")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "actions.showDetails" })).toHaveLength(2);
  });

  it("shows announcement copy without inventing a concert when no next event is set", () => {
    render(<Hero latestRelease={{ title: "Rel" }} nextEvent={null} />);
    expect(screen.getByText("emptyUpcoming.heading")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "emptyUpcoming.pastCta" })).toHaveAttribute(
      "href",
      "/shows#past-shows",
    );
    expect(screen.getByRole("link", { name: "hero.secondaryCta" })).toHaveAttribute(
      "href",
      "/shows",
    );
  });

  it("shows loading copy in the concert card while home catalog is loading", () => {
    render(<Hero latestRelease={{ title: "Rel" }} nextEvent={null} nextEventLoading />);
    expect(screen.getByText("status.loading")).toBeInTheDocument();
    expect(screen.queryByText("emptyUpcoming.heading")).not.toBeInTheDocument();
  });

  it("shows empty-upcoming copy after home catalog load or fetch failure when there is no next event", () => {
    render(<Hero latestRelease={{ title: "Rel" }} nextEvent={null} nextEventLoading={false} />);
    expect(screen.getByText("emptyUpcoming.heading")).toBeInTheDocument();
    expect(screen.queryByText("status.loading")).not.toBeInTheDocument();
  });

  it("uses the concert photo instead of the logo placeholder", () => {
    const { container } = render(<Hero latestRelease={{ title: "Rel" }} />);
    const painted = Array.from(container.querySelectorAll("[style]")).map(
      (node) => node.getAttribute("style") || "",
    );
    expect(painted.some((style) => style.includes("/assets/bg-hero.jpg"))).toBe(true);
    expect(painted.some((style) => style.includes("logo-placeholder"))).toBe(false);
    expect(
      screen.getByRole("link", { name: "actions.allMedia" }).querySelector("img"),
    ).toHaveAttribute("src", "/assets/gallery/photos/457239530.jpg");
  });

  it("fits the hero photograph to the full band on a narrow screen", () => {
    const { container } = render(<Hero latestRelease={{ title: "Rel" }} />);
    const hero = container.querySelector("section");
    expect(hero).toHaveClass("bg-[length:100%_auto]");
    expect(hero).toHaveClass("bg-top");
    expect(hero).toHaveClass("bg-no-repeat");
    expect(hero).toHaveClass("md:bg-cover");
    expect(hero).toHaveClass("md:bg-center");
    expect(hero.getAttribute("style") || "").not.toMatch(/background-size:\s*cover/);
    expect(hero.getAttribute("style") || "").not.toMatch(/background-position:\s*center/);
  });

  it("gives the hero card photograph a translated alt that is not empty", () => {
    render(<Hero latestRelease={{ title: "Rel" }} />);
    const photo = screen.getByRole("link", { name: "actions.allMedia" }).querySelector("img");
    expect(photo).toHaveAttribute("alt", "hero.photoAlt");
    expect(photo.getAttribute("alt")).not.toBe("");
  });

  it("makes the desktop hero card a media-page link, including the photo", () => {
    render(<Hero latestRelease={{ title: "Rel" }} />);
    const card = screen.getByRole("link", { name: "actions.allMedia" });
    expect(card).toHaveAttribute("href", "/media");
    expect(card.querySelector("img")).toBeTruthy();
    expect(card).toHaveTextContent("sections.media");
    expect(card).toHaveTextContent("actions.allMedia");
  });

  it("keeps the landscape hero card photograph wide enough to show every musician", () => {
    render(<Hero latestRelease={{ title: "Rel" }} />);
    const photo = screen.getByRole("link", { name: "actions.allMedia" }).querySelector("img");
    const photoFile = path.join(__dirname, "../../public", HERO_CARD_PHOTO_URL);
    const { width, height } = jpegPixelSize(photoFile);
    expect(width).toBeGreaterThan(height);
    expect(photo).toHaveClass("object-cover");
    expect(frameAspectRatio(photo.parentElement)).toBeGreaterThanOrEqual(width / height - 0.01);
  });

  it("renders Header and switches to text logo on image error", () => {
    render(<Header />);
    const img = screen.getByRole("img");
    expect(img).toHaveAttribute("src", "/assets/logo.png");
    expect(img).toHaveClass("h-12");
    fireEvent.error(img);
    expect(screen.getByText("brand")).toHaveClass("tracking-[0.22em]");
  });

  it("shows language endonyms in the header", () => {
    render(<Header />);
    expect(screen.getByRole("navigation", { name: "locale.label" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Deutsch" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "English" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Русский" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Français" })).toBeInTheDocument();
  });

  it("keeps every public section in a wrapping header nav", () => {
    render(<Header />);
    const publicSections = [
      ["/music", "nav.music"],
      ["/shows", "nav.shows"],
      ["/media", "nav.media"],
      ["/press", "nav.press"],
      ["/forum", "nav.forum"],
      ["/chat", "nav.chat"],
    ];
    const nav = screen.getByRole("link", { name: "nav.music" }).closest("nav");
    expect(nav).toHaveClass("flex-wrap");
    expect(nav).not.toHaveClass("overflow-x-auto");
    for (const [href, label] of publicSections) {
      const link = screen.getByRole("link", { name: label });
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveClass("whitespace-nowrap");
      expect(nav).toContainElement(link);
    }
  });

  it("publishes the measured header height for the page offset", () => {
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      height: 168,
      width: 1280,
      top: 0,
      left: 0,
      bottom: 168,
      right: 1280,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    render(<Header />);
    expect(document.documentElement.style.getPropertyValue("--header-height")).toBe("168px");
  });

  it("hides the login control while the session is still resolving", () => {
    useAuth.mockReturnValue({ user: null, logout: jest.fn(), loading: true });
    render(<Header />);
    expect(screen.queryByRole("link", { name: "nav.login" })).not.toBeInTheDocument();
    expect(screen.queryByText("actions.logout")).not.toBeInTheDocument();
  });

  it("shows the account chip for a signed-in visitor and the login link otherwise", () => {
    const { rerender } = render(<Header />);
    expect(screen.getByRole("link", { name: "nav.login" })).toHaveAttribute("href", "/login");

    useAuth.mockReturnValue({ user: { username: "alex" }, logout: jest.fn(), loading: false });
    rerender(<Header />);
    expect(screen.queryByRole("link", { name: "nav.login" })).not.toBeInTheDocument();
    expect(screen.getByText("actions.logout")).toBeInTheDocument();
  });

  it("shows a release cover in a square frame without cropping", () => {
    render(<ReleaseCover src="https://example.com/hideout-cover.jpg" alt="Hideout" />);
    const cover = screen.getByRole("img", { name: "Hideout" });
    expect(cover).toHaveAttribute("src", "https://example.com/hideout-cover.jpg");
    expect(cover).toHaveClass("object-contain");
    expect(cover).not.toHaveClass("object-cover");
    expect(cover.parentElement).toHaveClass("aspect-square");
    expect(cover.parentElement).not.toHaveClass("aspect-[16/10]");
  });

  it("keeps the square release frame when the cover URL is missing", () => {
    const { container } = render(<ReleaseCover alt="Hideout" />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.firstChild).toHaveClass("aspect-square");
  });

  it("shows a press card picture in a square frame without cropping", () => {
    render(<PressPicture imageUrl="/assets/press/credits-post-1.jpg" title="Thanks" />);
    const picture = screen.getByRole("img", { name: "Thanks" });
    expect(picture).toHaveAttribute("src", "/assets/press/credits-post-1.jpg");
    expect(picture).toHaveClass("object-contain");
    expect(picture).not.toHaveClass("object-cover");
    expect(picture).not.toHaveClass("h-auto");
    expect(picture.parentElement).toHaveClass("aspect-square");
    expect(picture.parentElement).not.toHaveClass("aspect-[16/10]");
  });

  it("keeps a homepage press thumbnail outside the square card frame", () => {
    render(
      <PressPicture imageUrl="/assets/press/song-lyrics.jpg" title="Lyrics" layout="thumbnail" />,
    );
    const picture = screen.getByRole("img", { name: "Lyrics" });
    expect(picture).toHaveClass("h-20");
    expect(picture).toHaveClass("object-contain");
    expect(picture.parentElement).not.toHaveClass("aspect-square");
  });

  it("renders no press picture when the image URL is missing", () => {
    const { container } = render(<PressPicture title="Thanks" />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.firstChild).toBeNull();
  });

  it("shows a song still in full without a cropped frame", () => {
    render(<SongStill src="/assets/gallery/videos/vk-456239185.jpg" alt="Вампир" />);
    const still = screen.getByRole("img", { name: "Вампир" });
    expect(still).toHaveAttribute("src", "/assets/gallery/videos/vk-456239185.jpg");
    expect(still).toHaveClass("object-contain");
    expect(still).not.toHaveClass("object-cover");
    expect(still).not.toHaveClass("aspect-[16/10]");
  });

  it("keeps a landscape song still readable in the compact list thumbnail", () => {
    render(
      <SongStill src="/assets/gallery/videos/vk-456239185.jpg" alt="Вампир" layout="thumbnail" />,
    );
    const still = screen.getByRole("img", { name: "Вампир" });
    expect(still).toHaveClass("object-contain");
    expect(still).not.toHaveClass("object-cover");
    expect(still).toHaveClass("h-12");
    expect(still).toHaveClass("w-auto");
    expect(still).not.toHaveClass("w-12");
  });

  it("fits a portrait concert poster into a square frame without cropping", () => {
    render(
      <ShowImage
        src="/assets/gallery/photos/underground-metal-fest-xii.jpg"
        alt="Underground Metal Fest XII"
        layout="square"
      />,
    );
    const poster = screen.getByRole("img", { name: "Underground Metal Fest XII" });
    expect(poster).toHaveClass("object-contain");
    expect(poster).not.toHaveClass("object-cover");
    expect(poster).not.toHaveClass("h-auto");
    expect(poster.parentElement).toHaveClass("aspect-square");
  });

  it("keeps a natural-height concert poster on the show page", () => {
    render(
      <ShowImage
        src="/assets/gallery/photos/underground-metal-fest-xii.jpg"
        alt="Underground Metal Fest XII"
        className="max-h-[80vh]"
      />,
    );
    const poster = screen.getByRole("img", { name: "Underground Metal Fest XII" });
    expect(poster).toHaveClass("object-contain");
    expect(poster).toHaveClass("h-auto");
    expect(poster).toHaveClass("w-full");
    expect(poster).toHaveClass("max-h-[80vh]");
    expect(poster.parentElement).not.toHaveClass("aspect-square");
  });
});
