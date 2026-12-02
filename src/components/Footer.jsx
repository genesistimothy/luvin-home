import { Link } from "react-router-dom";
import { formatHours, formatWhatsAppDisplay } from "../config/contact";
import { SHOW_PROJECTS_BLOG } from "../config/features";

const linkClass = "text-[0.95rem] text-umber transition-colors hover:text-clay-strong";

export default function Footer({ siteSettings, whatsAppLink }) {
  const hours = formatHours(siteSettings.operatingHours);
  const instagram = siteSettings.instagramUsername || "@luvinhome.id";
  const exploreLinks = [
    ["Products", "/products"],
    ["Services", "/services"],
    ...(SHOW_PROJECTS_BLOG ? [["Projects", "/projects"], ["Blog", "/blog"]] : []),
    ["Contact", "/contact"],
  ];

  return (
    <footer className="safe-x border-t border-oat bg-linen px-5 pb-28 pt-16 text-umber sm:px-8 lg:pb-16 lg:pt-20">
      <div className="site-container">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1.2fr]">
          <div>
            <div className="flex items-center gap-3">
              <img src="/luvin-logo-mark.svg" alt="" className="h-11 w-auto" />
              <span className="font-display text-[1.75rem] font-semibold leading-none text-cocoa">{siteSettings.brandName}</span>
            </div>
            <p className="mt-3 text-[0.62rem] uppercase tracking-[0.34em] text-clay-strong">{siteSettings.brandPromise}</p>
          </div>

          <div>
            <h3 className="eyebrow">Explore</h3>
            <ul className="mt-4 space-y-2.5">
              {exploreLinks.map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className={linkClass}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="eyebrow">Get in touch</h3>
            <ul className="mt-4 space-y-2.5 text-[0.95rem]">
              <li>
                <a href={whatsAppLink} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  WhatsApp {formatWhatsAppDisplay(siteSettings.whatsAppNumber)}
                </a>
              </li>
              {siteSettings.instagramUrl && (
                <li>
                  <a href={siteSettings.instagramUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    Instagram {instagram}
                  </a>
                </li>
              )}
              {hours && <li>Open {hours}</li>}
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-oat pt-5 text-xs text-umber/80">
          © {new Date().getFullYear()} {siteSettings.brandName}. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
