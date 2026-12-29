import { renderHook, waitFor } from "@testing-library/react";

import { fetchSiteLinks } from "../lib/contentApi";
import { useLiveSiteLinks } from "../lib/useLiveSiteLinks";

jest.mock("../lib/contentApi", () => ({
  fetchSiteLinks: jest.fn(),
}));

describe("useLiveSiteLinks", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("revalidates site links from the API when the language changes", async () => {
    fetchSiteLinks.mockResolvedValue([{ id: "vk", url: "https://vk.com/derf" }]);
    const { result } = renderHook(
      ({ lang }) => useLiveSiteLinks([{ id: "old", url: "https://example.com" }], lang),
      { initialProps: { lang: "en" } },
    );
    expect(result.current[0].id).toBe("old");
    await waitFor(() => expect(fetchSiteLinks).toHaveBeenCalledWith("en"));
    await waitFor(() => expect(result.current[0].id).toBe("vk"));
  });
});
