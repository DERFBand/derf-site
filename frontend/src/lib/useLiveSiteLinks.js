import { useEffect, useState } from "react";

import { fetchSiteLinks } from "./contentApi";

/**
 * Site footer/social links from the API, revalidated when the catalogue language changes.
 *
 * @param {Array} initialSiteLinks Build-time links for first paint.
 * @param {string} lang Catalogue language code.
 * @returns {Array} Current site links.
 */
export function useLiveSiteLinks(initialSiteLinks, lang) {
  const [siteLinks, setSiteLinks] = useState(initialSiteLinks);

  useEffect(() => {
    let cancelled = false;
    fetchSiteLinks(lang)
      .then((links) => {
        if (!cancelled) setSiteLinks(links || []);
      })
      .catch(() => {
        if (!cancelled) setSiteLinks([]);
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  return siteLinks;
}
