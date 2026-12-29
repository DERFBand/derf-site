import { render, screen } from "@testing-library/react";

import PlainTextWithLinks, { plainTextLinkSegments } from "../lib/plainTextWithLinks";

describe("plainTextLinkSegments", () => {
  it("splits a single URL out of surrounding text", () => {
    expect(plainTextLinkSegments("Live: https://vkvideo.ru/video-1 end")).toEqual([
      { type: "text", value: "Live: " },
      { type: "url", value: "https://vkvideo.ru/video-1" },
      { type: "text", value: " end" },
    ]);
  });
});

describe("PlainTextWithLinks", () => {
  it("renders description URLs as external links", () => {
    render(
      <PlainTextWithLinks
        text="Recording: https://www.youtube.com/watch?v=abc123."
        className="text-sm"
      />,
    );
    const link = screen.getByRole("link", { name: "https://www.youtube.com/watch?v=abc123" });
    expect(link).toHaveAttribute("href", "https://www.youtube.com/watch?v=abc123");
    expect(link).toHaveAttribute("target", "_blank");
  });
});
