import { useEffect, useSyncExternalStore } from "react";

import {
  getPendingCatalogRevalidations,
  subscribeCatalogRevalidation,
} from "./catalogRevalidationGate";

/**
 * Signals Playwright prerender when primary page data is ready for SEO snapshot.
 *
 * @param {boolean} ready Whether the page has enough content to snapshot.
 */
export function usePrerenderReady(ready) {
  const pendingRevalidations = useSyncExternalStore(
    subscribeCatalogRevalidation,
    getPendingCatalogRevalidations,
    () => 0,
  );
  const snapshotReady = ready && pendingRevalidations === 0;

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    if (!snapshotReady) {
      document.documentElement.removeAttribute("data-prerender-ready");
      return undefined;
    }
    document.documentElement.setAttribute("data-prerender-ready", "true");
    return () => {
      document.documentElement.removeAttribute("data-prerender-ready");
    };
  }, [snapshotReady]);
}
