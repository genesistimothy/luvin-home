import {useEffect, useState} from 'react'
import {fallbackContent} from '../data/fallbackContent'
import {dropRetired, RETIRED_COPY} from '../data/retiredCopy'
import {sanityClient} from '../lib/sanityClient'
import {sanityImageUrl} from '../lib/sanityImage'
import {fetchSupabaseContent, supabaseContentEnabled} from '../lib/supabaseContent'
import {cmsContentQuery} from '../lib/queries'

const populated = (value) => Array.isArray(value) && value.length > 0
// v3: older caches may hold the previous hero copy and tagline, so they are dropped (and anything
// retired that is still in a cache or in the CMS is replaced by the current copy, see retiredCopy.js).
const CMS_CACHE_KEY = 'luvin:cmsContent:v3'
const COPY_KEYS = ['heroEyebrow', 'heroTitle', 'heroDescription', 'vision', 'mission', 'segments']

const blank = (value) => value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)

/** The homepage and site settings with the current copy wherever the source is empty or holds retired copy. */
function withCurrentCopy(homepage, siteSettings) {
  const currentHomepage = {...homepage}
  for (const key of COPY_KEYS) if (blank(currentHomepage[key])) currentHomepage[key] = fallbackContent.homepage[key]
  return {
    homepage: dropRetired(currentHomepage, RETIRED_COPY.homepage, fallbackContent.homepage),
    siteSettings: dropRetired(siteSettings, RETIRED_COPY.siteSettings, fallbackContent.siteSettings),
  }
}

function readCachedContent() {
  try {
    const raw = window.localStorage.getItem(CMS_CACHE_KEY)
    if (!raw) return null
    const cached = JSON.parse(raw)
    return {...cached, ...withCurrentCopy(cached.homepage || {}, cached.siteSettings || {})}
  } catch {
    return null
  }
}

function writeCachedContent(content) {
  try {
    window.localStorage.setItem(CMS_CACHE_KEY, JSON.stringify(content))
  } catch {
    // Storage unavailable (private mode, quota) — cache is best-effort only.
  }
}

function normalizeCms(data) {
  const homepage = {...fallbackContent.homepage, ...(data.homepage || {})}
  if (data.homepage?.heroImage?.image) {
    homepage.heroImage = {
      ...data.homepage.heroImage,
      url: sanityImageUrl(data.homepage.heroImage, {width: 1920, quality: 88}),
    }
  }

  const mergedSettings = {...fallbackContent.siteSettings, ...(data.siteSettings || {})}
  if (data.siteSettings?.openGraphImage) {
    mergedSettings.openGraphImageUrl = sanityImageUrl(data.siteSettings.openGraphImage, {width: 1200, height: 630, quality: 88})
  }
  // A retired or empty value still stored in the CMS must never hide the current copy.
  const current = withCurrentCopy(homepage, mergedSettings)

  return {
    ...fallbackContent,
    homepage: current.homepage,
    siteSettings: current.siteSettings,
    collections: populated(data.collections) ? data.collections : fallbackContent.collections,
    products: populated(data.products)
      ? data.products.map((product) => ({
          ...product,
          mainImageUrl: sanityImageUrl(product.mainImage, {width: 900}),
          galleryImageUrls: (product.galleryImages || []).map((galleryImage) => ({
            url: sanityImageUrl(galleryImage, {width: 1400}),
            altText: galleryImage.altText,
          })),
        }))
      : fallbackContent.products,
    faqs: populated(data.faqs) ? data.faqs : fallbackContent.faqs,
  }
}

export function useCmsContent() {
  const [content, setContent] = useState(() => readCachedContent() || fallbackContent)

  useEffect(() => {
    const controller = new AbortController()

    if (supabaseContentEnabled) {
      const timer = window.setTimeout(() => controller.abort(), 8000)
      fetchSupabaseContent({signal: controller.signal})
        .then((data) => {
          const normalized = normalizeCms(data || {})
          setContent(normalized)
          writeCachedContent(normalized)
        })
        .catch((error) => {
          if (error?.name !== 'AbortError' && import.meta.env.DEV) {
            console.info('Supabase content unavailable; using local fallback.')
          }
        })
        .finally(() => window.clearTimeout(timer))
      return () => {
        window.clearTimeout(timer)
        controller.abort()
      }
    }

    if (!sanityClient) return undefined

    sanityClient
      .fetch(cmsContentQuery, {}, {signal: controller.signal})
      .then((data) => {
        const normalized = normalizeCms(data || {})
        setContent(normalized)
        writeCachedContent(normalized)
      })
      .catch((error) => {
        if (error?.name !== 'AbortError' && import.meta.env.DEV) {
          console.info('Sanity content unavailable; using local fallback.')
        }
      })

    return () => controller.abort()
  }, [])

  return content
}

export function useHomepageSeo(siteSettings) {
  useEffect(() => {
    if (!siteSettings) return
    if (siteSettings.seoDefaultTitle) document.title = siteSettings.seoDefaultTitle

    const description = document.querySelector('meta[name="description"]')
    if (description && siteSettings.seoDefaultDescription) {
      description.setAttribute('content', siteSettings.seoDefaultDescription)
    }

    const ogTitle = document.querySelector('meta[property="og:title"]')
    const ogDescription = document.querySelector('meta[property="og:description"]')
    const ogImage = document.querySelector('meta[property="og:image"]')
    if (ogTitle && siteSettings.seoDefaultTitle) ogTitle.setAttribute('content', siteSettings.seoDefaultTitle)
    if (ogDescription && siteSettings.seoDefaultDescription) ogDescription.setAttribute('content', siteSettings.seoDefaultDescription)
    if (ogImage && siteSettings.openGraphImageUrl) ogImage.setAttribute('content', siteSettings.openGraphImageUrl)
  }, [siteSettings])
}
