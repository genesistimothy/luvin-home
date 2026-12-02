/**
 * Validation for the homepage content the admin can edit (/admin/content). Pure: the route reads and
 * writes the `homepage` row. Only the fields below are ever written; the rest of the row is kept.
 */

export const SEGMENT_KEYS = ['home', 'apartment', 'villa', 'office']
export const MAX_MISSION_LINES = 8
export const HERO_STYLES = ['arch', 'fullbleed']
export const OVERLAY_MIN = 20
export const OVERLAY_MAX = 60
export const OVERLAY_DEFAULT = 40

/** The full-bleed veil in percent: a whole number from 20 to 60; 40 when missing or not a number. */
export function overlayPercent(value) {
  const number = Number(value)
  if (value === null || value === undefined || value === '' || !Number.isFinite(number)) return OVERLAY_DEFAULT
  return Math.min(OVERLAY_MAX, Math.max(OVERLAY_MIN, Math.round(number)))
}
const IMAGE_URL_MAX = 500

const text = (value, max) => (typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim().slice(0, max) : '')

const secureUrl = (value) => {
  const url = text(value, IMAGE_URL_MAX)
  return /^https:\/\/[^\s]+$/.test(url) ? url : ''
}

/**
 * @param {Record<string, any>} input
 * @returns {{errors: string[]} | {fields: Record<string, any>}}
 */
export function validateHomepageInput(input) {
  const errors = []
  const fields = {}

  const heroTitle = text(input.heroTitle, 160)
  if (!heroTitle) errors.push('The headline is required.')
  fields.heroTitle = heroTitle
  fields.heroEyebrow = text(input.heroEyebrow, 120)
  fields.heroDescription = text(input.heroDescription, 400)
  // "arch" (text + an arch photo frame) or "fullbleed" (a large photo behind the text). Anything else is arch.
  fields.heroStyle = HERO_STYLES.includes(input.heroStyle) ? input.heroStyle : 'arch'
  fields.heroOverlay = overlayPercent(input.heroOverlay)

  const vision = text(input.vision, 500)
  if (!vision) errors.push('The vision is required.')
  fields.vision = vision

  const mission = Array.isArray(input.mission) ? input.mission.map((line) => text(line, 200)).filter(Boolean) : []
  if (mission.length < 1) errors.push('Add at least one mission line.')
  if (mission.length > MAX_MISSION_LINES) errors.push(`The mission can have at most ${MAX_MISSION_LINES} lines.`)
  fields.mission = mission.slice(0, MAX_MISSION_LINES)

  const seen = new Set()
  const segments = []
  for (const segment of Array.isArray(input.segments) ? input.segments : []) {
    const key = text(segment?.key, 32).toLowerCase()
    if (!SEGMENT_KEYS.includes(key)) { errors.push(`Unknown segment "${key}".`); continue }
    if (seen.has(key)) { errors.push(`Segment "${key}" appears twice.`); continue }
    seen.add(key)
    const title = text(segment.title, 40)
    const tagline = text(segment.tagline, 160)
    if (!title || !tagline) errors.push(`Segment "${key}" needs a title and a tagline.`)
    segments.push({ key, title, tagline })
  }
  if (segments.length !== SEGMENT_KEYS.length) errors.push('All four segments (Home, Apartment, Villa, Office) are required.')
  // Keep the cards in the fixed order whatever order the form sent.
  fields.segments = SEGMENT_KEYS.map((key) => segments.find((segment) => segment.key === key)).filter(Boolean)

  // The hero image is optional: omit it to keep the current one, send null to clear it.
  if (input.heroImage !== undefined) {
    if (input.heroImage === null) fields.heroImage = null
    else {
      const url = secureUrl(input.heroImage?.url)
      if (!url) errors.push('The hero image needs a valid https URL.')
      else {
        const variants = Array.isArray(input.heroImage.variants)
          ? input.heroImage.variants
              .filter((variant) => Number.isFinite(Number(variant?.width)) && secureUrl(variant?.url))
              .map((variant) => ({ url: secureUrl(variant.url), width: Number(variant.width) }))
          : []
        fields.heroImage = {
          url,
          altText: text(input.heroImage.altText, 160) || 'Luvin Home living room',
          ...(variants.length ? { variants } : {}),
        }
      }
    }
  }

  return errors.length ? { errors } : { fields }
}

/** What the editor needs from a homepage row. */
export function homepageEditorView(data = {}) {
  return {
    heroEyebrow: data.heroEyebrow ?? null,
    heroTitle: data.heroTitle ?? null,
    heroDescription: data.heroDescription ?? null,
    heroImage: data.heroImage ?? null,
    heroStyle: HERO_STYLES.includes(data.heroStyle) ? data.heroStyle : null,
    heroOverlay: data.heroOverlay === undefined || data.heroOverlay === null ? null : overlayPercent(data.heroOverlay),
    vision: data.vision ?? null,
    mission: Array.isArray(data.mission) ? data.mission : null,
    segments: Array.isArray(data.segments) ? data.segments : null,
  }
}
