import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('index.html declares canonical, og:url and an absolute og:image on luvinhome.id', () => {
  const html = read('index.html')
  assert.match(html, /<link rel="canonical" href="https:\/\/luvinhome\.id\/" \/>/)
  assert.match(html, /<meta property="og:url" content="https:\/\/luvinhome\.id\/" \/>/)
  assert.match(html, /<meta property="og:image" content="https:\/\/luvinhome\.id\/hero-living-room\.jpg" \/>/)
})

test('sitemap.xml lists only luvinhome.id public pages', () => {
  const xml = read('public/sitemap.xml')
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  assert.ok(locs.length >= 4)
  assert.ok(!locs.some((loc) => /\/(projects|blog)$/.test(loc)), 'projects and blog are hidden from the site and the sitemap')
  for (const loc of locs) assert.ok(loc.startsWith('https://luvinhome.id/'), loc)
  assert.ok(!locs.some((loc) => /admin|api|wishlist|compare/.test(loc)))
})

test('robots.txt blocks admin and api and points to the sitemap', () => {
  const txt = read('public/robots.txt')
  assert.match(txt, /Disallow: \/admin/)
  assert.match(txt, /Disallow: \/api\//)
  assert.match(txt, /Sitemap: https:\/\/luvinhome\.id\/sitemap\.xml/)
})
