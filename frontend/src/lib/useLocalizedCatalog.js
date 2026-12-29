import { useTranslation } from "next-i18next";
import { useEffect, useRef, useState } from "react";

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

export function useLocalizedCatalog({
  staticLang,
  initialValue,
  fetchValue,
  initiallyFailed = false,
  /** When true (default), always revalidate from the API so admin/catalog edits appear without redeploy. */
  forceClientFetch = true,
}) {
  const { i18n } = useTranslation("common");
  const lang = catalogLang(i18n.language || DEFAULT_LOCALE);
  const clientOnly = staticLang == null || initiallyFailed;
  const [value, setValue] = useState(initialValue);
  const [loading, setLoading] = useState(clientOnly);
  const [failed, setFailed] = useState(initiallyFailed);
  const initialValueRef = useRef(initialValue);
  initialValueRef.current = initialValue;

  useEffect(() => {
    if (!skipClientCatalogFetch(staticLang, lang, initiallyFailed, forceClientFetch)) {
      return undefined;
    }
    setValue(initialValue);
    setLoading(false);
    setFailed(Boolean(initiallyFailed));
    return undefined;
  }, [lang, staticLang, initiallyFailed, forceClientFetch, initialValue]);

  useEffect(() => {
    if (skipClientCatalogFetch(staticLang, lang, initiallyFailed, forceClientFetch)) {
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    fetchValue(lang)
      .then((data) => {
        if (!cancelled) setValue(data);
      })
      .catch(() => {
        if (!cancelled) {
          const fallback = initialValueRef.current;
          setValue(Array.isArray(fallback) ? [] : null);
          setFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lang, staticLang, initiallyFailed, forceClientFetch, fetchValue]);

  return { value, loading, failed, lang };
}
