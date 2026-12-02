/**
 * Copy that was replaced by the owner's final wording. A CMS row, a Sanity document or an old cached copy
 * can still carry these exact strings; they must never hide the current copy, so wherever content is read
 * a value that equals a retired one is swapped for the current fallback. (Anything the owner writes
 * differently is theirs and is left alone.)
 */
export const RETIRED_COPY = {
  homepage: {
    heroEyebrow: ["Thoughtful furniture for the life within"],
    heroTitle: ["Every Space Tells a Story."],
    heroDescription: [
      "We create timeless, comfortable pieces for the rooms where life unfolds—and the homes people love coming back to.",
    ],
    vision: [
      "To become the quiet, lasting presence in every home we help shape — furniture that feels less like a purchase, and more like it always belonged.",
    ],
    // A mission is retired when it starts with the old first line.
    mission: [["Choosing honest materials and considered proportions over passing trends."]],
  },
  siteSettings: {
    brandPromise: ["Stories of Living"],
    seoDefaultTitle: [
      "Luvin Home — Thoughtful Furniture for Everyday Living",
      "Luvin Home | Every Space Tells a Story",
    ],
    seoDefaultDescription: [
      "Discover timeless, comfortable furniture designed for the rooms where life unfolds.",
      "Discover thoughtfully designed furniture and home collections from Luvin Home, created to bring warmth, comfort, and meaning into every space.",
    ],
  },
};

/** Old product names that may still be inside a stored WhatsApp message or SEO title. */
export const RETIRED_PRODUCT_NAMES = [
  "Sierra Woven Sofa",
  "Aurelia 131",
  "Arden Dining Chair",
];

export const mentionsRetiredProductName = (text) =>
  RETIRED_PRODUCT_NAMES.some((name) => String(text ?? "").toLowerCase().includes(name.toLowerCase()));

const isRetired = (value, retiredList) => {
  if (Array.isArray(value)) return retiredList.some((old) => Array.isArray(old) && old[0] === value[0]);
  return typeof value === "string" && retiredList.includes(value.trim());
};

/**
 * @param {Record<string, any>} values a homepage or siteSettings object
 * @param {Record<string, any[]>} retired the matching entry of RETIRED_COPY
 * @param {Record<string, any>} current the values to use instead
 */
export function dropRetired(values, retired, current) {
  const result = { ...values };
  for (const [key, list] of Object.entries(retired)) {
    if (isRetired(result[key], list)) result[key] = current[key];
  }
  return result;
}
