import { Link } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";
import { useContentQuery } from "../hooks/useContentQuery";
import { step, useScrollReveal } from "../hooks/useScrollReveal";
import { mergeServiceContent } from "../data/services";

export default function ServicesPage() {
  const { data } = useContentQuery({ type: "service" });
  const services = mergeServiceContent(data);
  useScrollReveal();

  return (
    <>
      <section className="page-shell bg-cream">
        <div className="site-container">
          <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Services" }]} />
          <div className="mt-8 max-w-2xl">
            <p className="eyebrow fade-up">Services</p>
            <h1 className="section-title head-gap fade-up" style={step(1)}>
              Our Services
            </h1>
            <span className="fade-up mt-6 block h-px w-14 bg-clay" style={step(2)} aria-hidden="true" />
            <p className="fade-up mt-6 text-[1.05rem] leading-8 text-umber" style={step(2)}>
              From design consultation to full-scale project execution, our team walks alongside you through
              every stage of your space&apos;s journey.
            </p>
          </div>

          <ol className="mt-14 border-t border-oat lg:mt-20">
            {services.map((service, index) => (
              <li key={service.slug} className="fade-up border-b border-oat" style={step(index)}>
                <Link
                  to={`/services/${service.slug}`}
                  className="group grid items-baseline gap-x-10 gap-y-3 py-9 sm:grid-cols-[4.5rem_minmax(0,1fr)] lg:grid-cols-[6rem_minmax(0,1fr)_auto] lg:py-12"
                >
                  <span className="font-display text-[2.5rem] font-medium leading-none text-clay lg:text-[3.25rem]" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h2 className="font-display text-[1.9rem] font-medium leading-[1.1] text-cocoa transition-colors duration-300 group-hover:text-clay-strong lg:text-[2.25rem]">
                      {service.name}
                    </h2>
                    <p className="mt-3 max-w-xl leading-7 text-umber">{service.summary}</p>
                  </div>
                  <span className="inline-flex items-center gap-2 text-[0.72rem] font-medium uppercase tracking-[0.18em] text-clay-strong sm:col-start-2 lg:col-start-3">
                    Learn more
                    <span className="transition-transform duration-500 group-hover:translate-x-1" aria-hidden="true">→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section-shell bg-linen">
        <div className="site-container max-w-3xl text-center">
          <p className="eyebrow fade-up">Let&apos;s talk</p>
          <h2 className="section-title head-gap fade-up" style={step(1)}>
            Tell us about your space.
          </h2>
          <p className="fade-up mx-auto mt-6 max-w-xl text-[1.05rem] leading-8 text-umber" style={step(2)}>
            Share what you have in mind and we will reply on WhatsApp or email.
          </p>
          <div className="fade-up mt-9" style={step(3)}>
            <Link to="/contact" className="btn-primary">
              Contact us
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
