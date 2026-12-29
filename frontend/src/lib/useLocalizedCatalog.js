import { useTranslation } from "next-i18next";
import { useEffect, useRef, useState } from "react";

import { beginCatalogRevalidation, endCatalogRevalidation } from "./catalogRevalidationGate";
import { DEFAULT_LOCALE, catalogLang } from "./locale";

export function skipClientCatalogFetch(
  staticLang,
  lang,
  initiallyFailed = false,
  forceClientFetch = true,
) {
  if (forceClientFetch || initiallyFailed) return false;
  return staticLang != null && lang === staticLang;
}

/** Background API revalidation when static props already match the active locale. */
export function catalogRevalidateInBackground(
  staticLang,
  lang,
  initiallyFailed = false,
  forceClientFetch = true,
) {
  return forceClientFetch && !initiallyFailed && staticLang != null && lang === staticLang;
}

// Default forceClientFetch keeps admin edits live without a redeploy.
export function useLocalizedCatalog({
  staticLang,
  initialValue,
  fetchValue,
  initiallyFailed = false,
  forceClientFetch = true,
}) {
  const { i18n } = useTranslation("common");
  const lang = catalogLang(i18n.language || DEFAULT_LOCALE);
  const clientOnly = staticLang == null || initiallyFailed;
  const [value, setValue] = useState(initialValue);
  const [loading, setLoading] = useState(clientOnly);
  const [revalidating, setRevalidating] = useState(false);
  const [failed, setFailed] = useState(initiallyFailed);
  const initialValueRef = useRef(initialValue);
  initialValueRef.current = initialValue;

  useEffect(() => {
    if (!skipClientCatalogFetch(staticLang, lang, initiallyFailed, forceClientFetch)) {
      return undefined;
    }
    setValue(initialValue);
    setLoading(false);
    setRevalidating(false);
    setFailed(Boolean(initiallyFailed));
    return undefined;
  }, [lang, staticLang, initiallyFailed, forceClientFetch, initialValue]);

  useEffect(() => {
    if (skipClientCatalogFetch(staticLang, lang, initiallyFailed, forceClientFetch)) {
      return undefined;
    }
    const background = catalogRevalidateInBackground(
      staticLang,
      lang,
      initiallyFailed,
      forceClientFetch,
    );
    let cancelled = false;
    if (background) {
      setRevalidating(true);
      beginCatalogRevalidation();
    } else {
      setLoading(true);
      setFailed(false);
    }
    fetchValue(lang)
      .then((data) => {
        if (!cancelled) setValue(data);
      })
      .catch(() => {
        if (!cancelled) {
          if (background) {
            setFailed(Boolean(initiallyFailed));
            return;
          }
          const fallback = initialValueRef.current;
          setValue(Array.isArray(fallback) ? [] : null);
          setFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          if (background) {
            setRevalidating(false);
            endCatalogRevalidation();
          }
        }
      });
    return () => {
      cancelled = true;
      if (background) {
        endCatalogRevalidation();
      }
    };
  }, [lang, staticLang, initiallyFailed, forceClientFetch, fetchValue]);

  return { value, loading, failed, lang, revalidating };
}
