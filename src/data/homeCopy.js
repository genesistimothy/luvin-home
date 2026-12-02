/**
 * Homepage copy that has a code fallback. The live values come from the `homepage` content row
 * (edited in /admin/content); these are used when the row has no value or the CMS is unreachable.
 */

// The owner's approved copy (2026-12). The hero subheadline is also the default SEO description.
export const heroDescription =
  "Furniture, decor, and interior projects for every space, from homes and villas to apartments and offices. Elegant to look at, comfortable to live in.";

export const vision = "To be the partner that brings out the best in every space.";

/** An acrostic: the first letters of the lines spell LUVIN. */
export const mission = [
  "Listen first — Understand every client's needs, space, and lifestyle.",
  "Unite everything — Bring products, design, and projects together in one place.",
  "Value quality — Choose trusted materials and craftsmanship that last.",
  "Inspire every space — Create solutions for homes, apartments, villas, and offices.",
  "Nurture comfort — Make elegance feel easy, every single day.",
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

/**
 * A mission line "Listen first — Understand every client's needs." becomes the large letter (L), the bold
 * phrase ("Listen first") and the muted description. A line without " — " is all phrase, no description.
 */
export function splitMissionLine(line) {
  const text = String(line ?? "").trim();
  const [lead, ...rest] = text.split(/\s+[—–]\s+/);
  return { letter: lead.slice(0, 1), lead, description: rest.join(" — ") };
}

export const HERO_OVERLAY_MIN = 20;
export const HERO_OVERLAY_MAX = 60;
export const HERO_OVERLAY_DEFAULT = 40;

/** The full-bleed hero's veil strength in percent: a whole number from 20 to 60, 40 when missing or invalid. */
export function heroOverlayValue(value) {
  const number = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(number)) return HERO_OVERLAY_DEFAULT;
  return Math.min(HERO_OVERLAY_MAX, Math.max(HERO_OVERLAY_MIN, Math.round(number)));
}

/**
 * Splits a headline around an emphasised phrase ("Bring Out the Best in" + "Every Space." + ""), matched
 * case-insensitively. No match means no emphasis.
 */
export function splitEmphasis(text, phrase) {
  const value = String(text ?? "");
  const index = phrase ? value.toLowerCase().indexOf(String(phrase).toLowerCase()) : -1;
  if (index < 0) return { before: value, emphasis: "", after: "" };
  return { before: value.slice(0, index), emphasis: value.slice(index, index + phrase.length), after: value.slice(index + phrase.length) };
}

/**
 * The message box on /contact. A chip fills it with the segment's text, and a different chip swaps it, but
 * anything the visitor typed themselves is never overwritten.
 * @param {string} current what is in the box now
 * @param {string} previousPrefill the text the last chip put there ("" if none)
 * @param {string} nextPrefill the text the newly chosen chip would put there
 */
export function applyPrefill(current, previousPrefill, nextPrefill) {
  const typed = String(current ?? "");
  if (typed.trim() === "" || typed === previousPrefill) return nextPrefill;
  return typed;
}

/** First letter and the rest of an acrostic line, so the initial can be set large. */
export function splitInitial(line) {
  const text = String(line ?? "").trim();
  return { initial: text.slice(0, 1), rest: text.slice(1) };
}
