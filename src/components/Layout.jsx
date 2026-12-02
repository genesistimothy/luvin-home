import { useEffect, useLayoutEffect } from "react";
import { Outlet, useLocation, useSearchParams } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import FloatingWhatsApp from "./FloatingWhatsApp";
import { createWhatsAppLink } from "../config/contact";
import { useCmsContent, useHomepageSeo } from "../hooks/useCmsContent";
import { useCanonicalUrl } from "../hooks/useCanonicalUrl";
import { SavedProductsProvider } from "../context/SavedProductsContext";
import { getScenarioContent } from "../data/devWorstCase";
import DevDataToggle from "../dev/DevDataToggle";

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Every route change starts at the top (before paint, while the new page is still fading in, so there is no
 * visible jump). A visit to /contact?segment=... then scrolls smoothly to the inquiry form.
 */
function useRouteScroll() {
  const { pathname, search } = useLocation();
  const wantsForm = pathname === "/contact" && new URLSearchParams(search).has("segment");

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);

  useEffect(() => {
    if (!wantsForm) return undefined;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("inquiry-form")?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [wantsForm, pathname, search]);
}

export default function Layout() {
  const content = useCmsContent();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  useRouteScroll();

  // Dev-only data switch: ?data=worst|empty|one|many. Swaps the data at the
  // same boundary the CMS uses, so what breaks is the component, not an edit.
  const scenario = import.meta.env.DEV ? getScenarioContent(params.get("data")) : null;
  const data = scenario ? { ...content, ...scenario } : content;

  const { siteSettings, collections } = data;
  const whatsAppLink = createWhatsAppLink(siteSettings.defaultWhatsAppMessage, siteSettings.whatsAppNumber);

  useHomepageSeo(siteSettings);
  useCanonicalUrl();

  return (
    <SavedProductsProvider>
      <Navbar siteSettings={siteSettings} collections={collections} whatsAppLink={whatsAppLink} />
      <main key={pathname} className="page-fade">
        <Outlet context={data} />
      </main>
      <Footer siteSettings={siteSettings} whatsAppLink={whatsAppLink} />
      <FloatingWhatsApp whatsAppLink={whatsAppLink} />
      {import.meta.env.DEV && <DevDataToggle />}
    </SavedProductsProvider>
  );
}
