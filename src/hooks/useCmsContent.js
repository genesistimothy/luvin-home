import {useEffect, useState} from 'react'
import {fallbackContent} from '../data/fallbackContent'
import {sanityClient} from '../lib/sanityClient'
import {sanityImageUrl} from '../lib/sanityImage'
import {fetchSupabaseContent, supabaseContentEnabled} from '../lib/supabaseContent'
import {cmsContentQuery} from '../lib/queries'

const populated = (value) => Array.isArray(value) && value.length > 0
// v2: older caches hold the previous copy and tagline, so they are dropped.
const CMS_CACHE_KEY = 'luvin:cmsContent:v2'
const RETIRED_TAGLINES = ['Stories of Living']

function readCachedContent() {
  try {
    const raw = window.localStorage.getItem(CMS_CACHE_KEY)
    return raw ? JSON.parse(raw) : null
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

  const siteSettings = {...fallbackContent.siteSettings, ...(data.siteSettings || {})}
  // A retired tagline still stored in the CMS must not hide the current one.
  if (RETIRED_TAGLINES.includes(String(siteSettings.brandPromise ?? '').trim())) {
    siteSettings.brandPromise = fallbackContent.siteSettings.brandPromise
  }
  if (data.siteSettings?.openGraphImage) {
    siteSettings.openGraphImageUrl = sanityImageUrl(data.siteSettings.openGraphImage, {width: 1200, height: 630, quality: 88})
  }

  return {
    ...fallbackContent,
    homepage,
    siteSettings,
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
