import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { SITE_ORIGIN } from "../config/site";

/**
 * Keeps <link rel="canonical"> and og:url on the primary domain for the
 * current route, so the same page reached via luvin-home.vercel.app points
 * search engines at luvinhome.id. Query strings and hashes are dropped.
 */
export function useCanonicalUrl() {
  const { pathname } = useLocation();

  useEffect(() => {
    const path = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
    const url = `${SITE_ORIGIN}${path}`;
    const canonical = document.querySelector('link[rel="canonical"]');
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (canonical) canonical.setAttribute("href", url);
    if (ogUrl) ogUrl.setAttribute("content", url);
  }, [pathname]);
}
