import {useEffect, useState} from 'react'
import {fallbackContent} from '../data/fallbackContent'
import {cmsImageUrl} from '../lib/cmsImage'
import {fetchSupabaseContent, supabaseContentEnabled} from '../lib/supabaseContent'

const populated = (value) => Array.isArray(value) && value.length > 0
// Bump the key when a cached copy must be dropped (v3: the hero copy changed in Dec 2026).
const CMS_CACHE_KEY = 'luvin:cmsContent:v3'

function readCachedContent() {
  try {
    const raw = window.localStorage.getItem(CMS_CACHE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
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
  const mergedSettings = {...fallbackContent.siteSettings, ...(data.siteSettings || {})}
  if (data.siteSettings?.openGraphImage) {
    mergedSettings.openGraphImageUrl = cmsImageUrl(data.siteSettings.openGraphImage, {width: 1200})
  }
  return {
    ...fallbackContent,
    homepage,
    siteSettings: mergedSettings,
    collections: populated(data.collections) ? data.collections : fallbackContent.collections,
    products: populated(data.products)
      ? data.products.map((product) => ({
          ...product,
          mainImageUrl: cmsImageUrl(product.mainImage, {width: 900}),
          galleryImageUrls: (product.galleryImages || []).map((galleryImage) => ({
            url: cmsImageUrl(galleryImage, {width: 1400}),
            sourceUrl: galleryImage.url,
            altText: galleryImage.altText,
            colour: galleryImage.colour,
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

    return undefined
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
