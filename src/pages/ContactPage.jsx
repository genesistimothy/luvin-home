import { useOutletContext, useSearchParams } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import Breadcrumb from "../components/Breadcrumb";
import ContactForm from "../components/form/ContactForm";
import { createWhatsAppLink, formatDeliveryArea, formatHours, formatWhatsAppDisplay } from "../config/contact";
import { segments as defaultSegments } from "../data/homeCopy";

function DetailRow({ label, children }) {
  if (!children) return null;
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-hair py-3.5">
      <dt className="text-[0.7rem] font-normal uppercase tracking-[0.2em] text-umber">{label}</dt>
      <dd className="text-right text-[1rem] text-cocoa">{children}</dd>
    </div>
  );
}

export default function ContactPage() {
  const { siteSettings, faqs, homepage } = /** @type {any} */ (useOutletContext());
  const [searchParams] = useSearchParams();
  const segments = homepage?.segments?.length ? homepage.segments : defaultSegments;
  const whatsAppLink = createWhatsAppLink(siteSettings.defaultWhatsAppMessage, siteSettings.whatsAppNumber);
  const mapQuery = encodeURIComponent(siteSettings.businessAddress || siteSettings.brandName || "Luvin Home");
  const linkClass = "text-cocoa underline decoration-clay underline-offset-4 transition-colors hover:text-clay-strong";

  return (
    <section className="section-shell bg-cream !pb-16 !pt-28 lg:!pb-20 lg:!pt-32">
      <div className="site-container">
        <div className="grid items-start gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Contact" }]} />
            <p className="eyebrow mt-8 flex items-center gap-4">
              <span className="h-px w-10 bg-clay" aria-hidden="true" />
              <span>Contact</span>
            </p>
            <h1 className="section-title mt-4 max-w-[13ch]">
              Let&apos;s talk about <em className="font-medium italic text-clay-strong">your space.</em>
            </h1>
            <p className="mt-5 max-w-md text-[1.05rem] leading-8 text-umber">
              Tell us a little about your space, or chat with us directly on WhatsApp.
            </p>
            <a href={whatsAppLink} target="_blank" rel="noopener noreferrer" className="btn-primary mt-7">
              <MessageCircle size={15} aria-hidden="true" /> Chat on WhatsApp
            </a>

            <dl className="mt-9 max-w-md border-t border-hair">
              <DetailRow label="Hours">{formatHours(siteSettings.operatingHours)}</DetailRow>
              <DetailRow label="Delivery">{formatDeliveryArea(siteSettings.deliveryArea)}</DetailRow>
              <DetailRow label="WhatsApp">
                <a href={whatsAppLink} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  {formatWhatsAppDisplay(siteSettings.whatsAppNumber)}
                </a>
              </DetailRow>
              {siteSettings.instagramUrl && (
                <DetailRow label="Instagram">
                  <a href={siteSettings.instagramUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    {siteSettings.instagramUsername || "@luvinhome.id"}
                  </a>
                </DetailRow>
              )}
              <DetailRow label="Address">{siteSettings.businessAddress}</DetailRow>
              <DetailRow label="Email">{siteSettings.email}</DetailRow>
            </dl>

            {siteSettings.businessAddress && (
              <div className="mt-8 aspect-[4/3] max-w-md overflow-hidden rounded-[20px] border border-hair">
                <iframe
                  title="Luvin Home Location"
                  src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
                  className="h-full w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            )}
          </div>

          <ContactForm segments={segments} initialSegment={searchParams.get("segment") || ""} />
        </div>

        {faqs?.length > 0 && (
          <div className="mt-20 border-t border-hair pt-12">
            <p className="eyebrow">Frequently asked questions</p>
            <div className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-2">
              {faqs.map((faq) => (
                <div key={faq.question}>
                  <p className="font-display text-[1.4rem] font-medium leading-snug text-cocoa">{faq.question}</p>
                  <p className="mt-2 text-[0.97rem] leading-7 text-umber">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
