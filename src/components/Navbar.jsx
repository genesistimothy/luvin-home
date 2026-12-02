import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronDown, Heart, Menu, MessageCircle, Scale, X } from "lucide-react";
import { serviceLinks } from "../data/services";
import { slugify } from "../lib/slug";
import { useSavedProducts } from "../context/SavedProductsContext";
import { SHOW_PROJECTS_BLOG, SHOW_WISHLIST_COMPARE } from "../config/features";

const externalLinkProps = {
  target: "_blank",
  rel: "noopener noreferrer",
};

// Nav labels: uppercase, letter-spaced. The active page is deep gold with a gold underline.
const navBase = "relative border-b border-transparent pb-1 text-[0.75rem] font-medium uppercase tracking-[0.16em] transition-colors";
const navLinkClass = ({ isActive }) =>
  `${navBase} hover:text-clay-strong ${isActive ? "border-clay text-clay-strong" : "text-cocoa"}`;


// Hover intent: a short delay before opening and a slightly longer one before closing, so a mouse that
// crosses the gap or brushes past a label does not make the menu flicker.
export const HOVER_OPEN_MS = 150;
export const HOVER_CLOSE_MS = 250;

/**
 * A disclosure menu. `openId` lives in the navbar, so only one dropdown is ever open. It opens on hover
 * (with the delays above) and on click / Enter / Space / ArrowDown, and closes on an item click, a route
 * change, a click outside, Escape (focus returns to the trigger), and when focus leaves it.
 */
function NavDropdown({ id, label, items, openId, setOpenId }) {
  const open = openId === id;
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const timer = useRef(0);
  const panelId = `nav-menu-${id}`;

  const cancelTimer = () => window.clearTimeout(timer.current);
  useEffect(() => cancelTimer, []);

  const close = () => setOpenId((current) => (current === id ? null : current));
  const links = () => [...(wrapperRef.current?.querySelectorAll(`#${panelId} a`) || [])];
  const focusLink = (index) => {
    const list = links();
    if (list.length) list[(index + list.length) % list.length].focus();
  };

  const hoverOpen = (event) => {
    if (event.pointerType !== "mouse") return;
    cancelTimer();
    timer.current = window.setTimeout(() => setOpenId(id), HOVER_OPEN_MS);
  };
  const hoverClose = (event) => {
    if (event.pointerType !== "mouse") return;
    cancelTimer();
    timer.current = window.setTimeout(close, HOVER_CLOSE_MS);
  };

  const onTriggerKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      cancelTimer();
      setOpenId(id);
      window.requestAnimationFrame(() => focusLink(0));
    }
  };

  const onPanelKeyDown = (event) => {
    const list = links();
    const index = list.indexOf(document.activeElement);
    if (event.key === "ArrowDown") { event.preventDefault(); focusLink(index + 1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); focusLink(index <= 0 ? -1 : index - 1); }
    else if (event.key === "Home") { event.preventDefault(); focusLink(0); }
    else if (event.key === "End") { event.preventDefault(); focusLink(-1); }
  };

  const onWrapperKeyDown = (event) => {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      cancelTimer();
      close();
      triggerRef.current?.focus();
    }
  };

  const onBlur = (event) => {
    if (!wrapperRef.current?.contains(event.relatedTarget)) close();
  };

  return (
    <div
      ref={wrapperRef}
      data-nav-dropdown=""
      role="presentation"
      className="relative"
      onPointerEnter={hoverOpen}
      onPointerLeave={hoverClose}
      onKeyDown={onWrapperKeyDown}
      onBlur={onBlur}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => { cancelTimer(); setOpenId(open ? null : id); }}
        onKeyDown={onTriggerKeyDown}
        className={`${navBase} flex items-center gap-1.5 ${open ? "text-clay-strong" : "text-cocoa"} hover:text-clay-strong focus-visible:text-clay-strong`}
      >
        {label}
        <ChevronDown size={13} className={`transition duration-300 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {/* pt-3 (not margin) keeps the gap to the trigger inside the hover area, so moving the cursor down
          into the panel does not cross dead space. */}
      <div
        id={panelId}
        role="presentation"
        onKeyDown={onPanelKeyDown}
        className={`absolute left-0 top-full z-10 w-60 pt-3 transition duration-150 ${open ? "visible opacity-100" : "invisible opacity-0"}`}
      >
        <div className="rounded-2xl border border-oat bg-cream p-2 shadow-[0_20px_50px_rgba(43,31,24,0.12)]">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => { cancelTimer(); setOpenId(null); }}
              className="block rounded-xl px-3.5 py-2.5 text-[0.9rem] text-cocoa/80 transition hover:bg-linen hover:text-clay-strong focus-visible:bg-linen focus-visible:text-clay-strong focus-visible:outline-none"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function NavIconLink({ to, label, count, children }) {
  return (
    <Link
      to={to}
      aria-label={count > 0 ? `${label} (${count})` : label}
      className="relative inline-grid h-11 w-11 place-items-center rounded-full border border-oat text-cocoa transition duration-300 hover:border-clay hover:bg-linen motion-safe:active:scale-95"
    >
      {children}
      {count > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-cocoa px-1 text-[0.65rem] font-medium text-cream">
          {count}
        </span>
      )}
    </Link>
  );
}

export default function Navbar({ siteSettings, collections, whatsAppLink }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [openId, setOpenId] = useState(/** @type {string | null} */ (null));
  const { pathname } = useLocation();
  const { wishlist, compareIds } = useSavedProducts();

  // Escape closes the mobile menu and any open dropdown (the dropdown itself also returns focus to its trigger).
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        setOpenId(null);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  // A route change closes everything.
  useEffect(() => {
    setOpenId(null);
  }, [pathname]);

  // A press outside an open dropdown closes it.
  useEffect(() => {
    if (!openId) return undefined;
    const closeOnOutside = (event) => {
      const target = /** @type {any} */ (event.target);
      if (!target?.closest?.("[data-nav-dropdown]")) setOpenId(null);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    return () => document.removeEventListener("pointerdown", closeOnOutside);
  }, [openId]);

  const closeMenu = () => setIsMenuOpen(false);

  // The logo on the homepage scrolls smoothly back to the top (a link to the page you are on does nothing).
  const handleLogoClick = (event) => {
    closeMenu();
    if (pathname === "/") {
      event.preventDefault();
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, left: 0, behavior: reduced ? "auto" : "smooth" });
    }
  };

  const productItems = [
    { to: "/products", label: "All Products" },
    ...collections.map((collection) => ({
      to: `/products?kategori=${collection.slug || slugify(collection.name)}`,
      label: collection.name,
    })),
  ];

  const serviceItems = [
    { to: "/services", label: "All Services" },
    ...serviceLinks.map((service) => ({ to: `/services/${service.slug}`, label: service.name })),
  ];

  const mobileLinks = [
    ["Products", "/products"],
    ["Services", "/services"],
    ...(SHOW_PROJECTS_BLOG ? [["Projects", "/projects"], ["Blog", "/blog"]] : []),
    ["Contact", "/contact"],
    ...(SHOW_WISHLIST_COMPARE
      ? [
          [`Wishlist${wishlist.length ? ` (${wishlist.length})` : ""}`, "/wishlist"],
          [`Compare${compareIds.length ? ` (${compareIds.length})` : ""}`, "/compare"],
        ]
      : []),
  ];

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-oat bg-cream/[0.96] pt-[env(safe-area-inset-top)] backdrop-blur-md">
      {/* Same outer padding as every page section, so the logo and the WhatsApp button line up with page content. */}
      <nav className="safe-x px-5 py-3.5 sm:px-8">
        <div className="site-container flex flex-wrap items-center justify-between gap-y-2">
        <Link to="/" className="flex min-w-0 items-center gap-3" aria-label="Luvin Home — home" onClick={handleLogoClick}>
          <img src="/luvin-logo-mark.svg" alt="" className="h-10 w-auto shrink-0" />
          <span className="min-w-0">
            <span className="block whitespace-nowrap font-display text-[1.65rem] font-semibold leading-none text-cocoa">{siteSettings.brandName}</span>
            <span className="mt-1.5 hidden whitespace-nowrap text-[0.59rem] font-normal uppercase tracking-[0.34em] text-clay-strong sm:block">
              {siteSettings.brandPromise}
            </span>
          </span>
        </Link>
        <div className="hidden items-center gap-10 lg:flex">
          <NavDropdown id="products" label="Products" items={productItems} openId={openId} setOpenId={setOpenId} />
          <NavDropdown id="services" label="Services" items={serviceItems} openId={openId} setOpenId={setOpenId} />
          {SHOW_PROJECTS_BLOG && (
            <>
              <NavLink to="/projects" className={navLinkClass}>
                Projects
              </NavLink>
              <NavLink to="/blog" className={navLinkClass}>
                Blog
              </NavLink>
            </>
          )}
          <NavLink to="/contact" className={navLinkClass}>
            Contact
          </NavLink>
        </div>
        <div className="flex items-center gap-2">
          {SHOW_WISHLIST_COMPARE && (
            <>
              <NavIconLink to="/wishlist" label="Wishlist" count={wishlist.length}>
                <Heart size={19} aria-hidden="true" />
              </NavIconLink>
              <span className="hidden min-[360px]:inline-flex">
                <NavIconLink to="/compare" label="Compare products" count={compareIds.length}>
                  <Scale size={19} aria-hidden="true" />
                </NavIconLink>
              </span>
            </>
          )}
          <a href={whatsAppLink} {...externalLinkProps} className="btn-outline hidden sm:inline-flex">
            <MessageCircle size={15} aria-hidden="true" />
            WhatsApp
          </a>
          <button
            type="button"
            className="inline-grid h-11 w-11 place-items-center rounded-full border border-oat text-cocoa transition duration-300 hover:border-clay hover:bg-linen motion-safe:active:scale-95 lg:hidden"
            aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            {isMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
        </div>
      </nav>
      <div
        id="mobile-navigation"
        className={`${isMenuOpen ? "grid" : "hidden"} border-t border-oat bg-cream px-5 pb-6 pt-3 lg:hidden`}
      >
        {mobileLinks.map(([label, to]) => (
          <NavLink
            key={to}
            to={to}
            onClick={closeMenu}
            className={({ isActive }) =>
              `rounded-xl px-3 py-3.5 text-[0.8rem] font-medium uppercase tracking-[0.16em] transition duration-300 hover:bg-linen hover:text-clay-strong ${isActive ? "text-clay-strong" : "text-cocoa"}`
            }
          >
            {label}
          </NavLink>
        ))}
        <a href={whatsAppLink} {...externalLinkProps} onClick={closeMenu} className="btn-primary mt-3 sm:hidden">
          <MessageCircle size={15} aria-hidden="true" />
          WhatsApp
        </a>
      </div>
    </header>
  );
}
