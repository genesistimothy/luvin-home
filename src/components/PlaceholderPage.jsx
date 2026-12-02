import Breadcrumb from "./Breadcrumb";

export default function PlaceholderPage({ eyebrow = "Coming Soon", title, description, breadcrumbItems }) {
  return (
    <section className="section-shell min-h-[60vh] bg-cream pt-32 lg:pt-40">
      <div className="mx-auto max-w-4xl">
        <Breadcrumb items={breadcrumbItems} />
        <p className="section-kicker mt-6">{eyebrow}</p>
        <h1 className="mt-4 section-title">
          {title}
        </h1>
        {description && (
          <p className="mt-6 max-w-2xl text-[1.05rem] leading-8 text-cocoa/[0.68]">{description}</p>
        )}
      </div>
    </section>
  );
}
