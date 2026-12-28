jest.mock("next-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: "en-GB" } }),
}));

import { renderHook, waitFor } from "@testing-library/react";

import { fetchSongs } from "../lib/contentApi";
import { skipClientCatalogFetch, useLocalizedCatalog } from "../lib/useLocalizedCatalog";

jest.mock("../lib/contentApi", () => ({
  fetchSongs: jest.fn(),
}));

describe("useLocalizedCatalog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("skips client refetch when the locale matches the static catalogue language", () => {
    expect(skipClientCatalogFetch("en", "en")).toBe(true);
    expect(skipClientCatalogFetch("en", "de")).toBe(false);
    expect(skipClientCatalogFetch(null, "en")).toBe(false);
    expect(skipClientCatalogFetch("en", "en", true)).toBe(false);
    expect(skipClientCatalogFetch("en", "en", false, true)).toBe(false);
  });

  it("refetches when forceClientFetch is set", async () => {
    fetchSongs.mockResolvedValue([{ id: 3, title: "Fresh" }]);
    const { result } = renderHook(() =>
      useLocalizedCatalog({
        staticLang: "en",
        initialValue: [{ id: 1, title: "Stale" }],
        fetchValue: fetchSongs,
        forceClientFetch: true,
      }),
    );
    await waitFor(() => expect(fetchSongs).toHaveBeenCalled());
    await waitFor(() => expect(result.current.value[0].title).toBe("Fresh"));
  });

  it("refetches from the API when static catalogue generation failed", async () => {
    fetchSongs.mockResolvedValue([{ id: 9, title: "Live" }]);
    const { result } = renderHook(() =>
      useLocalizedCatalog({
        staticLang: "en",
        initialValue: [],
        fetchValue: fetchSongs,
        initiallyFailed: true,
      }),
    );
    await waitFor(() => expect(fetchSongs).toHaveBeenCalled());
    await waitFor(() => expect(result.current.value[0].title).toBe("Live"));
    await waitFor(() => expect(result.current.loading).toBe(false));
  });

  it("does not call the fetcher when static props already match the router locale", async () => {
    const { result } = renderHook(() =>
      useLocalizedCatalog({
        staticLang: "en",
        initialValue: [{ id: 1, title: "Save Your Life" }],
        fetchValue: fetchSongs,
      }),
    );
    expect(result.current.value[0].title).toBe("Save Your Life");
    expect(result.current.loading).toBe(false);
    await waitFor(() => expect(fetchSongs).not.toHaveBeenCalled());
  });

  it("follows updated static values when the parent fetch completes later", async () => {
    const { result, rerender } = renderHook(
      ({ initialValue }) =>
        useLocalizedCatalog({
          staticLang: "en",
          initialValue,
          fetchValue: fetchSongs,
        }),
      { initialProps: { initialValue: [] } },
    );
    expect(result.current.value).toEqual([]);
    rerender({ initialValue: [{ id: 2, title: "Schmerz" }] });
    await waitFor(() => expect(result.current.value[0].title).toBe("Schmerz"));
    expect(fetchSongs).not.toHaveBeenCalled();
  });
});
