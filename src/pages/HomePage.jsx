import { useEffect } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowRight, Briefcase, Building2, Home, Sparkles, Trees } from "lucide-react";
import { vision as defaultVision, mission as defaultMission, segments as defaultSegments, splitMissionLine } from "../data/homeCopy";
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

function SectionHeader({ kicker, title, description = "", align = "left" }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      {kicker && <p className="section-kicker">{kicker}</p>}
      <h2 className="section-title mt-4">{title}</h2>
      {description && (
        <p className="mt-5 max-w-2xl text-[1.05rem] leading-8 text-cocoa/[0.68] sm:text-lg">{description}</p>
      )}
    </div>
  );
}

function Hero({ homepage }) {
  return (
    <section id="home" className="relative min-h-[100svh] overflow-hidden bg-cocoa text-cream lg:min-h-[min(900px,100svh)]">
      <img
        src={homepage.heroImage?.url || "/hero-living-room.jpg"}
        srcSet={
          sanityImageSrcSet(homepage.heroImage, [800, 1200, 1600, 1920])
          || "/hero/hero-800.jpg 800w, /hero/hero-1200.jpg 1200w, /hero-living-room.jpg 1694w"
        }
        sizes="100vw"
        alt={homepage.heroImage?.altText || "Warm modern living room with Luvin Home furniture"}
        width="1694"
        height="928"
        loading="eager"
        fetchPriority="high"
        decoding="async"
        className="hero-media absolute inset-0 h-full w-full object-cover object-[58%_center] sm:object-center"
        onError={(event) => {
          event.currentTarget.style.display = "none";
        }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(34,23,18,0.9)_0%,rgba(47,33,27,0.64)_42%,rgba(62,44,35,0.12)_78%)]" />
      <div className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-cocoa/90 via-cocoa/30 to-transparent" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_35%,transparent_0%,rgba(28,18,14,0.14)_76%)]" />
      <div className="safe-x site-container relative flex min-h-[100svh] items-end px-5 pb-14 pt-32 sm:px-8 sm:pb-20 lg:min-h-[min(900px,100svh)] lg:pb-24">
        <div className="max-w-3xl">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-cream/30 bg-cocoa/10 px-4 py-2 text-xs font-semibold tracking-[0.04em] backdrop-blur-md sm:text-sm">
            <Sparkles size={16} />
            {homepage.heroEyebrow}
          </p>
          <h1 className="max-w-2xl font-display text-[2.8rem] leading-[1] tracking-[-0.035em] text-cream min-[390px]:text-5xl sm:text-6xl lg:text-[4.75rem]">
            {homepage.heroTitle}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-cream/[0.82] sm:text-lg sm:leading-8">
            {homepage.heroDescription}
          </p>
          <div className="mt-8">
            <a
              href={homepage.heroPrimaryCtaTarget || "/products"}
              className="premium-button inline-flex items-center justify-center gap-2 bg-cream px-7 py-4 text-sm font-bold text-cocoa hover:bg-linen"
            >
              {homepage.heroPrimaryCtaLabel}
              <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

const SEGMENT_ICONS = { home: Home, apartment: Building2, villa: Trees, office: Briefcase };
// Rich warm tones for the placeholder media, until real photos arrive (segment.image.url).
const SEGMENT_TONES = [
  "from-[#e2bd98] to-[#f3e1c9]",
  "from-[#d9b99b] to-[#efddc7]",
  "from-[#cdb391] to-[#ecdcc2]",
  "from-[#d6b29a] to-[#f0dcc8]",
];

/**
 * The whole card is one link. Media on top (a photo when `segment.image.url` is set, otherwise a warm
 * placeholder with an icon), then the title, the line, and a call to action. The text is never clamped.
 */
function SegmentCard({ segment, index }) {
  const Icon = SEGMENT_ICONS[segment.key] || Home;
  const photo = segment.image?.url;
  return (
    <Link
      to={`/contact?segment=${encodeURIComponent(segment.key)}`}
      aria-label={`Plan your ${segment.title.toLowerCase()}: ${segment.tagline}`}
      className="fade-up group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-oat/[0.6] bg-cream shadow-[0_16px_44px_rgba(62,44,35,0.07)] transition duration-300 ease-[var(--ease-premium)] motion-safe:hover:-translate-y-1.5 hover:border-clay/40 hover:shadow-[0_28px_64px_rgba(62,44,35,0.14)]"
    >
      <div className="relative aspect-[3/2] overflow-hidden">
        {photo ? (
          <img src={photo} alt={segment.image?.altText || ""} loading="lazy" className="media-zoom h-full w-full object-cover" />
        ) : (
          <div className={`grid h-full w-full place-items-center bg-gradient-to-br ${SEGMENT_TONES[index % SEGMENT_TONES.length]}`}>
            <span className="grid h-[4.5rem] w-[4.5rem] place-items-center rounded-full bg-cream/55 text-clay-strong shadow-[0_8px_24px_rgba(62,44,35,0.08)]">
              <Icon size={34} strokeWidth={1.4} aria-hidden="true" />
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="font-display text-2xl tracking-[-0.02em] text-cocoa">{segment.title}</h3>
        <p className="mt-2 flex-1 text-[0.95rem] leading-7 text-cocoa/[0.72]">{segment.tagline}</p>
        <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-clay-strong">
          Plan your {segment.title.toLowerCase()}
          <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

function SegmentsSection({ segments }) {
  return (
    <section id="spaces" className="section-shell bg-cream">
      <div className="site-container">
        <SectionHeader kicker="Spaces" title="Made for the way you live." />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:mt-12 xl:grid-cols-4">
          {segments.map((segment, index) => (
            <SegmentCard key={segment.key} segment={segment} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** The vision as a centred pull-quote, then the mission as a vertical list: L, U, V, I, N down the left. */
function ValuesSection({ vision, mission }) {
  return (
    <section id="values" className="section-shell bg-linen">
      <div className="site-container">
        <SectionHeader kicker="Who We Are" title="What we stand for." align="center" />

        <figure className="fade-up mx-auto mt-10 max-w-3xl text-center lg:mt-12">
          <figcaption className="section-kicker">Our Vision</figcaption>
          <blockquote className="mt-4 text-balance font-display text-[1.6rem] leading-snug tracking-[-0.015em] text-cocoa sm:text-[2rem]">
            {vision}
          </blockquote>
        </figure>

        <div className="mt-14 lg:mt-16">
          <p className="section-kicker text-center">Our Mission</p>
          <ol className="mt-6 divide-y divide-oat/70 border-y border-oat/70">
            {mission.map((line, index) => {
              const { letter, lead, description } = splitMissionLine(line);
              return (
                <li key={`${index}-${line}`} className="fade-up grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-x-5 py-5 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-x-8 sm:py-6">
                  <span className="text-center font-display text-[3rem] font-semibold leading-none text-gold sm:text-[3.75rem]" aria-hidden="true">
                    {letter}
                  </span>
                  <div className="min-w-0 pt-1 sm:pt-2">
                    <p className="text-lg font-bold leading-snug text-cocoa sm:text-xl">{lead}</p>
                    {description && (
                      <p className="mt-1.5 max-w-2xl leading-7 text-cocoa/[0.68]">{description}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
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
      <ValuesSection vision={vision} mission={mission} />
    </>
  );
}
