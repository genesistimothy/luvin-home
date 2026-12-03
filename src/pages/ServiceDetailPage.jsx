import { useMemo } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Breadcrumb from "../components/Breadcrumb";
import ConsultationForm from "../components/form/ConsultationForm";
import { useContentQuery } from "../hooks/useContentQuery";
import { step, useScrollReveal } from "../hooks/useScrollReveal";
import { cmsImageSrcSet, cmsImageUrl } from "../lib/cmsImage";
import { mergeServiceContent } from "../data/services";

export default function ServiceDetailPage() {
  const { slug } = useParams();
  const { siteSettings } = /** @type {any} */ (useOutletContext());
  const { data } = useContentQuery({ type: "service", slug });

  const service = useMemo(() => {
    const merged = mergeServiceContent(data ? [data] : []);
    return merged.find((item) => item.slug === slug);
  }, [data, slug]);
  useScrollReveal();

  if (!service) {
    return (
      <section className="page-shell flex min-h-[60vh] items-center bg-cream">
        <div className="mx-auto max-w-xl text-center">
          <p className="eyebrow">404</p>
          <h1 className="section-title head-gap">Service not found.</h1>
          <Link to="/services" className="btn-primary mt-8">
            Back to Services <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  const heroUrl = cmsImageUrl(service.heroImage, { width: 1600 });

  return (
    <>
      <section className="page-shell bg-cream">
        <div className="site-container">
          <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Services", to: "/services" }, { label: service.name }]} />

          <div className="mt-8 max-w-2xl">
            <p className="eyebrow fade-up">Services</p>
            <h1 className="section-title head-gap fade-up" style={step(1)}>
              {service.name}
            </h1>
            <span className="fade-up mt-6 block h-px w-14 bg-clay" style={step(2)} aria-hidden="true" />
            <p className="fade-up mt-6 text-[1.05rem] leading-8 text-umber" style={step(2)}>
              {service.summary}
            </p>
          </div>

          {heroUrl && (
            <div className="fade-up mt-12 aspect-[21/9] overflow-hidden rounded-[1.25rem] border border-oat/80 bg-linen">
              <img
                src={heroUrl}
                srcSet={cmsImageSrcSet(service.heroImage, [800, 1200, 1600])}
                sizes="(min-width: 1200px) 1136px, 100vw"
                alt={service.heroImage?.altText || service.name}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          {service.processSteps?.length > 0 && (
            <div className="mt-16 lg:mt-24">
              <p className="eyebrow fade-up">Our Process</p>
              <ol className="mt-8 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                {service.processSteps.map((processStep, index) => (
                  <li key={processStep.title} className="fade-up border-t border-oat pt-6" style={step(index)}>
                    <span className="font-display text-[2.25rem] font-medium leading-none text-clay">{String(index + 1).padStart(2, "0")}</span>
                    <h3 className="mt-4 font-display text-[1.5rem] font-medium leading-tight text-cocoa">{processStep.title}</h3>
                    <p className="mt-2 text-[0.95rem] leading-7 text-umber">{processStep.description}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </section>

      <section className="section-shell bg-linen">
        <div className="site-container">
          <p className="eyebrow fade-up">Start a Consultation</p>
          <h2 className="section-title head-gap fade-up" style={step(1)}>
            Tell us about your space.
          </h2>
          <div className="fade-up mt-10 max-w-2xl" style={step(2)}>
            <ConsultationForm
              serviceName={service.name}
              serviceSlug={service.slug}
              whatsAppNumber={siteSettings.whatsAppNumber}
            />
          </div>
        </div>
      </section>
    </>
  );
}
