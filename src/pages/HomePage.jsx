import { useEffect } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowRight, Briefcase, Building2, Home, Trees } from "lucide-react";
import { vision as defaultVision, mission as defaultMission, segments as defaultSegments, splitEmphasis, splitMissionLine } from "../data/homeCopy";
import { sanityImageSrcSet } from "../lib/sanityImage";

function useScrollReveal(content) {
  useEffect(() => {
    const elements = document.querySelectorAll(".fade-up");

    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8%", threshold: 0.12 },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [content]);
}

/** Internal targets use the router (no full reload); anything else is a plain link. */
function SmartLink({ to, className, children }) {
  return to.startsWith("/") ? (
    <Link to={to} className={className}>
      {children}
    </Link>
  ) : (
    <a href={to} className={className}>
      {children}
    </a>
  );
}

function Hero({ homepage }) {
  const { before, emphasis, after } = splitEmphasis(homepage.heroTitle, "Every Space.");
  return (
    <section id="home" className="safe-x bg-cream px-5 pb-16 pt-32 sm:px-8 sm:pb-24 sm:pt-36 lg:pb-28 lg:pt-40">
      <div className="site-container grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div>
          <p className="eyebrow flex items-center gap-4">
            <span className="h-px w-10 bg-clay" aria-hidden="true" />
            <span>✦ {homepage.heroEyebrow}</span>
          </p>
          <h1 className="mt-6 max-w-[14ch] font-display text-[clamp(2.75rem,5.4vw,4.625rem)] font-medium leading-[1.02] tracking-[-0.01em] text-cocoa sm:max-w-[16ch]">
            {before}
            {emphasis && <em className="font-medium italic text-clay-strong">{emphasis}</em>}
            {after}
          </h1>
          <p className="mt-7 max-w-xl text-[1.05rem] leading-8 text-umber sm:text-lg">{homepage.heroDescription}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-5">
            <SmartLink to={homepage.heroPrimaryCtaTarget || "/products"} className="btn-primary">
              {homepage.heroPrimaryCtaLabel || "Explore the collection"}
              <ArrowRight size={15} aria-hidden="true" />
            </SmartLink>
            <Link to="/contact" className="link-gold">
              Plan your space <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[26rem] lg:max-w-none lg:justify-self-center lg:pr-6">
          <div className="relative mx-auto w-full max-w-[26rem]">
            {/* A thin gold arch, offset behind the photo. */}
            <div className="arch absolute inset-0 translate-x-4 translate-y-4 border border-clay sm:translate-x-5 sm:translate-y-5" aria-hidden="true" />
            <div className="arch relative h-[26rem] overflow-hidden bg-linen sm:h-[33.75rem]">
              <img
                src={homepage.heroImage?.url || "/hero-living-room.jpg"}
                srcSet={
                  sanityImageSrcSet(homepage.heroImage, [800, 1200, 1600])
                  || "/hero/hero-800.jpg 800w, /hero/hero-1200.jpg 1200w, /hero-living-room.jpg 1694w"
                }
                sizes="(min-width: 1024px) 26rem, 90vw"
                alt={homepage.heroImage?.altText || "Warm modern living room with Luvin Home furniture"}
                width="1694"
                height="928"
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover object-[58%_center]"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const SEGMENT_ICONS = { home: Home, apartment: Building2, villa: Trees, office: Briefcase };
// Warm solid tones for the placeholder arches, until real photos arrive (segment.image.url). No gradients.
const SEGMENT_TONES = ["bg-[#E2CDB3]", "bg-[#DCC4A8]", "bg-[#D6BE9F]", "bg-[#DFC6AE]"];

/**
 * The whole card is one link: an arch photo (4:5) on top, then the title, the line and the call to action.
 * With `segment.image.url` the photo shows; until then a warm solid placeholder with a thin icon.
 */
function SegmentCard({ segment, index }) {
  const Icon = SEGMENT_ICONS[segment.key] || Home;
  const photo = segment.image?.url;
  return (
    <Link
      to={`/contact?segment=${encodeURIComponent(segment.key)}`}
      aria-label={`Plan your ${segment.title.toLowerCase()}: ${segment.tagline}`}
      className="fade-up group flex h-full flex-col"
    >
      <div className="arch relative aspect-[4/5] overflow-hidden border border-oat/80 transition duration-500 ease-[var(--ease-premium)] motion-safe:group-hover:-translate-y-1.5 group-hover:border-clay group-hover:shadow-[0_24px_50px_rgba(43,31,24,0.12)]">
        {photo ? (
          <img src={photo} alt={segment.image?.altText || ""} loading="lazy" className="media-zoom h-full w-full object-cover" />
        ) : (
          <div className={`grid h-full w-full place-items-center ${SEGMENT_TONES[index % SEGMENT_TONES.length]}`}>
            <Icon size={46} strokeWidth={1} className="text-clay-strong" aria-hidden="true" />
          </div>
        )}
      </div>
      <h3 className="mt-6 font-display text-[1.75rem] font-medium leading-none text-cocoa">{segment.title}</h3>
      <p className="mt-3 flex-1 text-[0.97rem] leading-7 text-umber">{segment.tagline}</p>
      <span className="mt-5 inline-flex items-center gap-2 text-[0.72rem] font-medium uppercase tracking-[0.18em] text-clay-strong">
        Plan your {segment.title.toLowerCase()}
        <span className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true">→</span>
      </span>
    </Link>
  );
}

function SegmentsSection({ segments }) {
  return (
    <section id="spaces" className="section-shell bg-linen">
      <div className="site-container">
        <p className="eyebrow">Spaces</p>
        <h2 className="section-title mt-4">Made for the way you live.</h2>
        <div className="mt-12 grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:mt-14 xl:grid-cols-4">
          {segments.map((segment, index) => (
            <SegmentCard key={segment.key} segment={segment} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** The vision: centred, its eyebrow between two short gold lines, the quote in italic Cormorant. */
function VisionSection({ vision }) {
  return (
    <section id="vision" className="section-shell bg-cream">
      <figure className="fade-up mx-auto max-w-3xl text-center">
        <figcaption className="eyebrow flex items-center justify-center gap-5">
          <span className="h-px w-10 bg-clay" aria-hidden="true" />
          <span>Our Vision</span>
          <span className="h-px w-10 bg-clay" aria-hidden="true" />
        </figcaption>
        <blockquote className="mt-8 text-balance font-display text-[clamp(1.75rem,3.2vw,2.625rem)] font-medium italic leading-[1.25] text-cocoa">
          {vision}
        </blockquote>
      </figure>
    </section>
  );
}

/** The mission on the dark band: LUVIN, then one column per letter (stacked on mobile) with thin gold dividers. */
function MissionSection({ mission }) {
  return (
    <section id="mission" className="section-shell bg-cocoa text-dark-text">
      <div className="site-container">
        <div className="text-center">
          <p className="eyebrow text-gold-soft">Our Mission</p>
          <p className="mt-4 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-medium tracking-[0.5em] text-gold-soft" aria-label="LUVIN">
            <span aria-hidden="true">LUVIN</span>
          </p>
        </div>
        <ol className="mt-14 grid divide-y divide-gold-soft/30 border-y border-gold-soft/30 lg:mt-16 lg:grid-cols-5 lg:divide-x lg:divide-y-0 lg:border-y-0">
          {mission.map((line, index) => {
            const { letter, lead, description } = splitMissionLine(line);
            return (
              <li key={`${index}-${line}`} className="fade-up px-0 py-8 lg:px-7 lg:py-2 lg:first:pl-0 lg:last:pr-0">
                <span className="block font-display text-[clamp(4rem,6vw,5.25rem)] font-medium leading-none text-gold-soft" aria-hidden="true">
                  {letter}
                </span>
                <p className="mt-5 font-display text-2xl font-medium leading-tight text-dark-text">{lead}</p>
                {description && <p className="mt-3 text-[0.95rem] leading-7 text-dark-muted">{description}</p>}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export default function HomePage() {
  const content = /** @type {any} */ (useOutletContext());
  const { homepage } = content;

  useScrollReveal(content);

  const vision = homepage.vision || defaultVision;
  const mission = Array.isArray(homepage.mission) && homepage.mission.length ? homepage.mission : defaultMission;
  const segments = Array.isArray(homepage.segments) && homepage.segments.length ? homepage.segments : defaultSegments;

  return (
    <>
      <Hero homepage={homepage} />
      <SegmentsSection segments={segments} />
      <VisionSection vision={vision} />
      <MissionSection mission={mission} />
    </>
  );
}
