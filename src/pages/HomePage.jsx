import { useEffect } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowRight, Briefcase, Building2, Home, Trees } from "lucide-react";
import { heroOverlayValue, vision as defaultVision, mission as defaultMission, segments as defaultSegments, splitEmphasis, splitMissionLine } from "../data/homeCopy";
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

/** Position in a staggered reveal: item 0 appears first, each next one 90ms later. */
const step = (index) => /** @type {import("react").CSSProperties} */ ({ "--i": index });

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

/**
 * One full screen: the section is at least 100svh tall, starts below the fixed header and centres its
 * content in what is left. Two styles, chosen in /admin/content: "arch" (text + an arch photo frame) and
 * "fullbleed" (a large photo behind the text, for when real photography arrives).
 */
function Hero({ homepage }) {
  const { before, emphasis, after } = splitEmphasis(homepage.heroTitle, "Every Space.");
  const fullBleed = homepage.heroStyle === "fullbleed";
  const heroImage = homepage.heroImage?.url || "/hero-living-room.jpg";
  const heroSrcSet = sanityImageSrcSet(homepage.heroImage, [800, 1200, 1600, 1920])
    || "/hero/hero-800.jpg 800w, /hero/hero-1200.jpg 1200w, /hero-living-room.jpg 1694w";
  const heroAlt = homepage.heroImage?.altText || "Warm modern living room with Luvin Home furniture";

  const text = (
    <div className={fullBleed ? "max-w-2xl" : ""}>
      <p className={`eyebrow fade-up flex items-center gap-4 ${fullBleed ? "!text-gold-soft" : ""}`} style={step(0)}>
        <span className={`h-px w-10 ${fullBleed ? "bg-gold-soft" : "bg-clay"}`} aria-hidden="true" />
        <span>✦ {homepage.heroEyebrow}</span>
      </p>
      <h1
        className={`fade-up mt-6 font-display text-[clamp(2.75rem,5.4vw,4.625rem)] font-medium leading-[1.02] tracking-[-0.01em] ${fullBleed ? "max-w-[16ch] text-dark-text" : "max-w-[14ch] text-cocoa sm:max-w-[16ch]"}`}
        style={step(1)}
      >
        {before}
        {emphasis && <em className={`font-medium italic ${fullBleed ? "text-gold-soft" : "text-clay-strong"}`}>{emphasis}</em>}
        {after}
      </h1>
      <p className={`fade-up mt-7 max-w-xl text-[1.05rem] leading-8 sm:text-lg ${fullBleed ? "text-dark-text/90" : "text-umber"}`} style={step(2)}>
        {homepage.heroDescription}
      </p>
      <div className="fade-up mt-9 flex flex-wrap items-center gap-x-8 gap-y-5" style={step(3)}>
        <SmartLink
          to={homepage.heroPrimaryCtaTarget || "/products"}
          className={fullBleed ? "btn-primary !bg-cream !text-cocoa hover:!bg-linen" : "btn-primary"}
        >
          {homepage.heroPrimaryCtaLabel || "Explore the collection"}
          <ArrowRight size={15} aria-hidden="true" />
        </SmartLink>
        <Link to="/contact" className={fullBleed ? "link-gold !border-gold-soft !text-dark-text hover:!text-gold-soft" : "link-gold"}>
          Plan your space <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );

  if (fullBleed) {
    return (
      <section id="home" className="relative isolate overflow-hidden bg-cocoa text-dark-text">
        <img
          src={heroImage}
          srcSet={heroSrcSet}
          sizes="100vw"
          alt={heroAlt}
          width="1694"
          height="928"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="hero-media absolute inset-0 -z-10 h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
        {/* A flat veil keeps the text readable on any photo. */}
        <div
          className="absolute inset-0 -z-10"
          style={{ backgroundColor: `rgba(43, 31, 24, ${heroOverlayValue(homepage.heroOverlay) / 100})` }}
          aria-hidden="true"
        />
        <div className="safe-x px-5 pt-[var(--header-h)] sm:px-8">
          <div className="site-container flex min-h-[calc(100svh-var(--header-h))] items-center py-14 lg:py-20">{text}</div>
        </div>
      </section>
    );
  }

  return (
    <section id="home" className="safe-x bg-cream px-5 pt-[var(--header-h)] sm:px-8">
      <div className="site-container grid min-h-[calc(100svh-var(--header-h))] items-center gap-14 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-16">
        {text}

        <div className="fade-up group relative mx-auto w-full max-w-[26rem] lg:justify-self-center lg:pr-6" style={step(2)}>
          <div className="relative mx-auto w-full max-w-[26rem]">
            {/* A thin gold arch, offset behind the photo. */}
            <div className="arch absolute inset-0 translate-x-4 translate-y-4 border border-clay sm:translate-x-5 sm:translate-y-5" aria-hidden="true" />
            <div className="arch relative h-[26rem] overflow-hidden bg-linen sm:h-[33.75rem] lg:h-[min(33.75rem,64svh)]">
              <img
                src={heroImage}
                srcSet={heroSrcSet}
                sizes="(min-width: 1024px) 860px, 170vw"
                alt={heroAlt}
                width="1694"
                height="928"
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="media-zoom h-full w-full object-cover object-[58%_center]"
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
      style={step(index)}
    >
      <div className="arch relative aspect-[4/5] overflow-hidden border border-oat/80 transition-colors duration-700 group-hover:border-clay">
        {photo ? (
          <img src={photo} alt={segment.image?.altText || ""} loading="lazy" className="media-zoom h-full w-full object-cover" />
        ) : (
          <div className={`media-zoom grid h-full w-full place-items-center ${SEGMENT_TONES[index % SEGMENT_TONES.length]}`}>
            <Icon size={46} strokeWidth={1} className="text-clay-strong" aria-hidden="true" />
          </div>
        )}
      </div>
      <h3 className="mt-6 font-display text-[1.75rem] font-medium leading-none text-cocoa">{segment.title}</h3>
      <p className="mt-3 flex-1 text-[0.97rem] leading-7 text-umber">{segment.tagline}</p>
      <span className="mt-5 inline-flex items-center gap-2 text-[0.72rem] font-medium uppercase tracking-[0.18em] text-clay-strong">
        Plan your {segment.title.toLowerCase()}
        <span className="transition-transform duration-500 group-hover:translate-x-1" aria-hidden="true">→</span>
      </span>
    </Link>
  );
}

function SegmentsSection({ segments }) {
  return (
    <section id="spaces" className="section-shell bg-linen">
      <div className="site-container">
        <p className="eyebrow fade-up">Spaces</p>
        <h2 className="section-title head-gap fade-up" style={step(1)}>Made for the way you live.</h2>
        <div className="content-gap grid gap-x-7 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
          {segments.map((segment, index) => (
            <SegmentCard key={segment.key} segment={segment} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** A calm, near full-screen moment: the vision, large and centred, with a lot of air around it. */
function VisionSection({ vision }) {
  return (
    <section id="vision" className="section-shell flex min-h-[80svh] items-center bg-cream">
      <figure className="mx-auto max-w-4xl text-center">
        <figcaption className="eyebrow fade-up flex items-center justify-center gap-5">
          <span className="h-px w-10 bg-clay" aria-hidden="true" />
          <span>Our Vision</span>
          <span className="h-px w-10 bg-clay" aria-hidden="true" />
        </figcaption>
        <blockquote className="head-gap fade-up text-balance font-display text-[clamp(2rem,4.4vw,3.75rem)] font-medium italic leading-[1.2] text-cocoa" style={step(1)}>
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
          <p className="eyebrow fade-up !text-gold-soft">Our Mission</p>
          <p className="head-gap fade-up font-display text-[clamp(2rem,3.6vw,3.125rem)] font-medium leading-[1.08] tracking-[0.5em] text-gold-soft" style={step(1)} aria-label="LUVIN">
            <span aria-hidden="true">LUVIN</span>
          </p>
        </div>
        <ol className="content-gap grid divide-y divide-gold-soft/30 border-y border-gold-soft/30 lg:grid-cols-5 lg:divide-x lg:divide-y-0 lg:border-y-0">
          {mission.map((line, index) => {
            const { letter, lead, description } = splitMissionLine(line);
            return (
              <li key={`${index}-${line}`} className="fade-up px-0 py-8 lg:px-7 lg:py-2 lg:first:pl-0 lg:last:pr-0" style={step(index)}>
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
