import { useEffect, useState } from "react";
import { fetchContentRows, supabaseContentEnabled } from "../lib/supabaseContent";

/**
 * Reads one content type (services, projects, articles) from Supabase. With a slug it returns one row or null.
 * When Supabase is not configured the data stays null and the page shows its local fallback.
 * @param {{type: string, slug?: string}} options
 */
export function useContentQuery({ type, slug }) {
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ data: null, loading: true, error: null });

  useEffect(() => {
    let cancelled = false;
    let settled = false;
    const controller = new AbortController();
    setState((current) => ({ ...current, loading: true }));

    // Do not leave a page blank forever if the content request hangs.
    const timer = window.setTimeout(() => {
      if (cancelled || settled) return;
      settled = true;
      setState({ data: null, loading: false, error: new Error("Content request timed out") });
    }, 8000);

    const done = (next) => {
      if (cancelled || settled) return;
      settled = true;
      setState(next);
    };
    const fail = (error) => {
      if (cancelled || settled) return;
      settled = true;
      setState({ data: null, loading: false, error });
    };

    if (supabaseContentEnabled && type) {
      fetchContentRows({ type, slug, signal: controller.signal })
        .then((rows) => done({ data: slug ? rows[0] || null : rows, loading: false, error: null }))
        .catch((error) => {
          if (error?.name !== "AbortError") fail(error);
        })
        .finally(() => window.clearTimeout(timer));
    } else {
      done({ data: null, loading: false, error: null });
      window.clearTimeout(timer);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [reloadKey, type, slug]);

  return { ...state, refetch: () => setReloadKey((key) => key + 1) };
}
