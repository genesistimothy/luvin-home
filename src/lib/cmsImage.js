/**
 * Image helpers for CMS content. Images live in Supabase Storage and a content row holds
 * {url, variants?: [{url, width}], altText, caption}; a plain string is already a URL.
 * @param {any} source
 * @param {{width?: number}} [options] the nearest stored variant is chosen
 */
export function cmsImageUrl(source, {width} = {}) {
  if (!source) return ''
  if (typeof source === 'string') return source
  if (source.variants?.length) {
    const target = Number(width) || source.variants[source.variants.length - 1].width
    const best = source.variants.reduce((current, variant) =>
      Math.abs(variant.width - target) < Math.abs(current.width - target) ? variant : current,
    )
    return best.url
  }
  return source.url || ''
}

/**
 * Responsive srcset for a CMS image. Returns an empty string for a plain URL or an empty source.
 * @param {any} source
 * @param {number[]} widths used when the image has a single file (declared at each width)
 */
export function cmsImageSrcSet(source, widths) {
  if (!source || typeof source === 'string') return ''
  if (source.variants?.length) {
    return source.variants.map((variant) => `${variant.url} ${variant.width}w`).join(', ')
  }
  // A single file: declare it at each width so a hardcoded fallback srcset does not win over the CMS image.
  return source.url ? widths.map((width) => `${source.url} ${width}w`).join(', ') : ''
}

/**
 * Keeps each stored photo once. Compared by the stored file (`sourceUrl`), not by the resized copy:
 * the same photo picked at two widths (main vs gallery) has two different urls.
 * @template {{url?: string, sourceUrl?: string}} T
 * @param {T[]} images
 * @returns {T[]}
 */
export function uniqueImages(images) {
  const seen = new Set()
  return images.filter((image) => {
    const key = image?.sourceUrl || image?.url
    return key && !seen.has(key) && seen.add(key)
  })
}
