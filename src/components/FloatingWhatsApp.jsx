import { MessageCircle } from "lucide-react";

export default function FloatingWhatsApp({ whatsAppLink }) {
  return (
    <a
      href={whatsAppLink}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Luvin Home on WhatsApp"
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))] z-40 inline-flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-cream/30 bg-cocoa text-cream shadow-[0_12px_32px_rgba(43,31,24,0.22)] transition-[transform,background-color] duration-200 ease-[var(--ease-premium)] motion-safe:hover:-translate-y-0.5 motion-safe:hover:scale-105 hover:bg-clay motion-safe:active:scale-95"
    >
      <MessageCircle size={22} />
    </a>
  );
}
