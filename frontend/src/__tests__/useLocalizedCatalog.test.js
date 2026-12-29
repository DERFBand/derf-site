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

  it("skipClientCatalogFetch is only used when forceClientFetch is false", () => {
    expect(skipClientCatalogFetch("en", "en", false, true)).toBe(false);
    expect(skipClientCatalogFetch("en", "en", false, false)).toBe(true);
    expect(skipClientCatalogFetch("en", "de", false, false)).toBe(false);
    expect(skipClientCatalogFetch(null, "en", false, false)).toBe(false);
    expect(skipClientCatalogFetch("en", "en", true, false)).toBe(false);
  });

  it("revalidates from the API by default when static props match the locale", async () => {
    fetchSongs.mockResolvedValue([{ id: 3, title: "Fresh" }]);
    const { result } = renderHook(() =>
      useLocalizedCatalog({
        staticLang: "en",
        initialValue: [{ id: 1, title: "Stale" }],
        fetchValue: fetchSongs,
      }),
    );
    expect(result.current.loading).toBe(false);
    expect(result.current.revalidating).toBe(true);
    await waitFor(() => expect(fetchSongs).toHaveBeenCalled());
    await waitFor(() => expect(result.current.value[0].title).toBe("Fresh"));
    await waitFor(() => expect(result.current.revalidating).toBe(false));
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

  it("can skip client revalidation when forceClientFetch is false", async () => {
    const { result } = renderHook(() =>
      useLocalizedCatalog({
        staticLang: "en",
        initialValue: [{ id: 1, title: "Save Your Life" }],
        fetchValue: fetchSongs,
        forceClientFetch: false,
      }),
    );
    expect(result.current.value[0].title).toBe("Save Your Life");
    expect(result.current.loading).toBe(false);
    await waitFor(() => expect(fetchSongs).not.toHaveBeenCalled());
  });

  it("follows updated static values when forceClientFetch is false", async () => {
    const { result, rerender } = renderHook(
      ({ initialValue }) =>
        useLocalizedCatalog({
          staticLang: "en",
          initialValue,
          fetchValue: fetchSongs,
          forceClientFetch: false,
        }),
      { initialProps: { initialValue: [] } },
    );
    expect(result.current.value).toEqual([]);
    rerender({ initialValue: [{ id: 2, title: "Schmerz" }] });
    await waitFor(() => expect(result.current.value[0].title).toBe("Schmerz"));
    expect(fetchSongs).not.toHaveBeenCalled();
  });
});
