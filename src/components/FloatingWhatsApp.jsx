import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { MessageCircle } from "lucide-react";

/**
 * Phones and tablets only (the header already has a WhatsApp button on desktop): a slim bar at the bottom.
 * It stays out of the way: hidden on the first screen, and again whenever the footer or the inquiry form is
 * on screen, so it never sits on top of the page's last lines or the form.
 */
export default function FloatingWhatsApp({ whatsAppLink }) {
  const { pathname } = useLocation();
  const [pastHero, setPastHero] = useState(false);
  const [nearEnd, setNearEnd] = useState(false);

  useEffect(() => {
    const update = () => setPastHero(window.scrollY > window.innerHeight * 0.8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [pathname]);

  useEffect(() => {
    const targets = [document.querySelector("footer"), document.getElementById("inquiry-form")].filter(Boolean);
    if (!targets.length || !("IntersectionObserver" in window)) return undefined;
    const visible = new Set();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target)));
      setNearEnd(visible.size > 0);
    });
    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      setNearEnd(false);
    };
  }, [pathname]);

  const show = pastHero && !nearEnd;

  return (
    <a
      href={whatsAppLink}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Luvin Home on WhatsApp"
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      className={`fixed inset-x-0 bottom-0 z-40 flex items-center justify-center gap-2.5 border-t border-oat bg-cream/[0.97] pb-[env(safe-area-inset-bottom)] text-[0.72rem] font-medium uppercase tracking-[0.2em] text-cocoa backdrop-blur-md transition-transform duration-500 ease-out lg:hidden ${show ? "translate-y-0" : "pointer-events-none translate-y-full"}`}
      style={{ minHeight: "calc(3rem + env(safe-area-inset-bottom))" }}
    >
      <MessageCircle size={16} className="text-clay-strong" aria-hidden="true" />
      Chat on WhatsApp
    </a>
  );
}
