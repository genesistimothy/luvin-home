/**
 * Homepage copy that has a code fallback. The live values come from the `homepage` content row
 * (edited in /admin/content); these are used when the row has no value or the CMS is unreachable.
 */

// TEMPORARY: the vision and mission wording is being replaced by the owner's approved copy
// (the mission becomes the LUVIN acrostic). These are the previous texts, kept until then.
export const vision =
  "To become the quiet, lasting presence in every home we help shape — furniture that feels less like a purchase, and more like it always belonged.";

export const mission = [
  "Choosing honest materials and considered proportions over passing trends.",
  "Guiding every step, from first conversation to the moment a piece settles into your space.",
  "Designing pieces meant to be lived with for years, not seasons.",
];

/** Space types shown on the homepage. `key` is stable; it is what /contact?segment= carries. */
export const segments = [
  { key: "home", title: "Home", tagline: "Warm, easy spaces you'll love coming back to." },
  { key: "apartment", title: "Apartment", tagline: "Smart, comfortable pieces that make every square metre count." },
  { key: "villa", title: "Villa", tagline: "Generous, relaxed spaces made for gathering and slow days." },
  { key: "office", title: "Office", tagline: "Considered spaces where people feel good and work well." },
];

export const SEGMENT_KEYS = segments.map((segment) => segment.key);

/** The segment (from the list given, default the code list) for a ?segment= value, or null. */
export function findSegment(key, list = segments) {
  const wanted = String(key || "").trim().toLowerCase();
  return list.find((segment) => segment.key === wanted) || null;
}

/** Message pre-filled on /contact when a visitor arrives from a segment card. */
export function segmentContactMessage(segment) {
  return `Hi Luvin Home, I'm looking for furniture for my ${String(segment.title || segment.key).toLowerCase()}. `;
}

/** First letter and the rest of an acrostic line, so the initial can be set large. */
export function splitInitial(line) {
  const text = String(line ?? "").trim();
  return { initial: text.slice(0, 1), rest: text.slice(1) };
}
