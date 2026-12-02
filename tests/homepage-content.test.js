import assert from 'node:assert/strict'
import {readdirSync, readFileSync, statSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {fileURLToPath} from 'node:url'
import dashboard from '../api/admin/dashboard.js'
import {homepageEditorView, overlayPercent, validateHomepageInput} from '../api/_lib/homepage.js'
import {dropRetired, RETIRED_COPY} from '../src/data/retiredCopy.js'
import {SESSION_COOKIE, signValue} from '../api/_lib/session.js'
import {askMessage} from '../src/lib/ask.js'
import {products} from '../src/data/products.js'
import {formatDeliveryArea, formatHours, formatWhatsAppDisplay} from '../src/config/contact.js'
import {applyPrefill, findSegment, heroDescription, heroOverlayValue, mission, segmentContactMessage, segments, splitEmphasis, splitInitial, splitMissionLine, vision} from '../src/data/homeCopy.js'

Object.assign(process.env, {
  ADMIN_SESSION_SECRET: 'test-secret-that-is-longer-than-thirty-two-characters',
  ADMIN_ALLOWED_EMAILS: 'owner@example.com',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
})

const valid = () => ({
  heroEyebrow: 'Elegant living, made comfy',
  heroTitle: 'Bring Out the Best in Every Space.',
  heroDescription: 'A subheadline.',
  vision: 'A vision.',
  mission: ['Line one', 'Line two'],
  segments: segments.map((segment) => ({...segment})),
})

// ---- validation ----------------------------------------------------------

test('valid homepage input is accepted and trimmed', () => {
  const result = validateHomepageInput({...valid(), heroTitle: '  Bring Out the Best in Every Space.  ', mission: [' Line one ', '', 'Line two']})
  assert.ok('fields' in result)
  assert.equal(result.fields.heroTitle, 'Bring Out the Best in Every Space.')
  assert.deepEqual(result.fields.mission, ['Line one', 'Line two'])
  assert.deepEqual(result.fields.segments.map((segment) => segment.key), ['home', 'apartment', 'villa', 'office'])
  assert.equal('heroImage' in result.fields, false, 'no heroImage key means keep the current image')
})

test('required fields, mission size and the four segments are enforced', () => {
  const bad = (change) => assert.ok('errors' in validateHomepageInput({...valid(), ...change}), JSON.stringify(change).slice(0, 80))
  bad({heroTitle: '  '})
  bad({vision: ''})
  bad({mission: []})
  bad({mission: ['', '  ']})
  bad({mission: Array.from({length: 9}, (_, i) => `Line ${i}`)})
  bad({segments: segments.slice(0, 3)})
  bad({segments: [...segments, {...segments[0]}]})
  bad({segments: [...segments.slice(0, 3), {key: 'castle', title: 'Castle', tagline: 'Nope'}]})
  bad({segments: segments.map((segment, i) => (i === 0 ? {...segment, tagline: ''} : segment))})
})

test('segments are kept in the fixed order whatever order the form sends', () => {
  const result = validateHomepageInput({...valid(), segments: [...segments].reverse()})
  assert.deepEqual(result.fields.segments.map((segment) => segment.key), ['home', 'apartment', 'villa', 'office'])
})

test('lengths are capped', () => {
  const result = validateHomepageInput({...valid(), heroTitle: 'x'.repeat(500), vision: 'y'.repeat(900), mission: ['z'.repeat(400)]})
  assert.equal(result.fields.heroTitle.length, 160)
  assert.equal(result.fields.vision.length, 500)
  assert.equal(result.fields.mission[0].length, 200)
})

test('hero image: https only, null clears, variants are filtered', () => {
  assert.ok('errors' in validateHomepageInput({...valid(), heroImage: {url: 'http://example.com/a.webp'}}))
  assert.ok('errors' in validateHomepageInput({...valid(), heroImage: {url: 'javascript:alert(1)'}}))
  assert.ok('errors' in validateHomepageInput({...valid(), heroImage: {}}))
  assert.equal(validateHomepageInput({...valid(), heroImage: null}).fields.heroImage, null)
  const ok = validateHomepageInput({
    ...valid(),
    heroImage: {url: 'https://x.supabase.co/a.webp', altText: '', variants: [{url: 'https://x.supabase.co/a-480.webp', width: 480}, {url: 'http://bad', width: 800}, {url: 'https://x.supabase.co/b.webp', width: 'wide'}], extra: 'dropped'},
  })
  assert.deepEqual(ok.fields.heroImage, {url: 'https://x.supabase.co/a.webp', altText: 'Luvin Home living room', variants: [{url: 'https://x.supabase.co/a-480.webp', width: 480}]})
})

test('the editor view only exposes the editable fields', () => {
  const view = homepageEditorView({heroTitle: 'T', faqTitle: 'not editable', intelligenceTitle: 'nope'})
  assert.deepEqual(Object.keys(view).sort(), ['heroDescription', 'heroEyebrow', 'heroImage', 'heroOverlay', 'heroStyle', 'heroTitle', 'mission', 'segments', 'vision'])
  assert.equal(view.heroTitle, 'T')
  assert.equal(view.vision, null)
})

// ---- the endpoint ---------------------------------------------------------

function adminRequest({method = 'GET', url = '/api/admin/content', body, headers = {}} = {}) {
  const token = signValue({email: 'owner@example.com', name: 'Owner', exp: Date.now() + 60_000})
  return {method, url, body, headers: {host: 'luvinhome.id', 'x-forwarded-proto': 'https', origin: 'https://luvinhome.id', cookie: `${SESSION_COOKIE}=${token}`, ...headers}}
}
const response = () => ({statusCode: 200, headers: {}, setHeader() {}, end(value) { this.body = value ? JSON.parse(value) : undefined }})
async function withFetch(handler, fn) {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, options = {}) => { calls.push({url: String(url), options}); return handler(String(url), options) }
  try { await fn(calls) } finally { globalThis.fetch = original }
}
const ok = (body) => ({ok: true, status: 200, json: async () => body})
const row = {id: 'homepage', type: 'homepage', status: 'published', updated_at: '2026-11-18T00:00:00Z', data: {faqTitle: 'A few things to know.', heroTitle: 'Old', heroImage: {url: 'https://x.supabase.co/old.webp', altText: 'old'}}}

test('GET returns the editable homepage fields', async () => {
  await withFetch(() => ok([row]), async () => {
    const res = response()
    await dashboard(adminRequest({url: '/api/admin/content'}), res)
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.homepage.heroTitle, 'Old')
    assert.equal('faqTitle' in res.body.homepage, false)
  })
})

test('PATCH writes the edited fields and keeps every other field of the row', async () => {
  await withFetch((url, options) => (options.method === 'PATCH' ? ok([]) : ok([row])), async (calls) => {
    const res = response()
    await dashboard(adminRequest({method: 'PATCH', url: '/api/admin/dashboard?resource=homepage', body: {homepage: valid()}}), res)
    assert.equal(res.statusCode, 200)
    const write = calls.find((call) => call.options.method === 'PATCH')
    assert.ok(write.url.endsWith('/rest/v1/content?id=eq.homepage'))
    const sent = JSON.parse(write.options.body)
    assert.equal(sent.data.faqTitle, 'A few things to know.', 'untouched fields survive')
    assert.equal(sent.data.heroTitle, 'Bring Out the Best in Every Space.')
    assert.deepEqual(sent.data.heroImage, row.data.heroImage, 'no heroImage in the request keeps the current one')
    assert.deepEqual(Object.keys(sent).sort(), ['data', 'updated_at'], 'only data is written')
  })
})

test('PATCH with invalid content is a 400 and writes nothing', async () => {
  await withFetch(() => ok([row]), async (calls) => {
    const res = response()
    await dashboard(adminRequest({method: 'PATCH', url: '/api/admin/content', body: {homepage: {...valid(), heroTitle: ''}}}), res)
    assert.equal(res.statusCode, 400)
    assert.equal(calls.filter((call) => call.options.method === 'PATCH').length, 0)
  })
})

test('the content endpoint needs a session, a same-origin PATCH, and refuses other methods', async () => {
  const anon = response()
  await dashboard({method: 'GET', url: '/api/admin/content', headers: {host: 'luvinhome.id'}}, anon)
  assert.equal(anon.statusCode, 401)

  const foreign = response()
  await dashboard(adminRequest({method: 'PATCH', url: '/api/admin/content', body: {homepage: valid()}, headers: {origin: 'https://evil.example'}}), foreign)
  assert.equal(foreign.statusCode, 403)

  await withFetch(() => ok([row]), async () => {
    const res = response()
    await dashboard(adminRequest({method: 'DELETE', url: '/api/admin/content'}), res)
    assert.equal(res.statusCode, 405)
  })
})

test('a row that is not the homepage is never written', async () => {
  await withFetch(() => ok([{...row, type: 'product'}]), async (calls) => {
    const res = response()
    await dashboard(adminRequest({method: 'PATCH', url: '/api/admin/content', body: {homepage: valid()}}), res)
    assert.equal(res.statusCode, 404)
    assert.equal(calls.filter((call) => call.options.method === 'PATCH').length, 0)
  })
})

// ---- deployment limits ------------------------------------------------------

test('the Hobby plan limit of 12 functions holds, and the rewrites point at existing functions', () => {
  const files = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) { if (name !== '_lib') walk(path) } else if (name.endsWith('.js')) files.push(path)
    }
  }
  walk(fileURLToPath(new URL('../api', import.meta.url)))
  assert.ok(files.length <= 12, `${files.length} functions`)

  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
  const rewrite = (source) => config.rewrites.find((entry) => entry.source === source)?.destination
  assert.equal(rewrite('/api/admin/categories'), '/api/admin/dashboard?resource=categories')
  assert.equal(rewrite('/api/admin/content'), '/api/admin/dashboard?resource=homepage')
  assert.equal(rewrite('/api/erp-sync'), '/api/keepalive')
})

// ---- site copy ---------------------------------------------------------------

test('segments, pre-filled contact message and acrostic initials', () => {
  assert.deepEqual(segments.map((segment) => segment.key), ['home', 'apartment', 'villa', 'office'])
  assert.equal(findSegment('VILLA').title, 'Villa')
  assert.equal(findSegment('castle'), null)
  assert.equal(findSegment(null), null)
  assert.equal(segmentContactMessage(findSegment('office')), "Hi Luvin Home, I'm looking for furniture for my office. ")
  assert.deepEqual(splitInitial('Love every detail'), {initial: 'L', rest: 'ove every detail'})
  assert.deepEqual(splitInitial(''), {initial: '', rest: ''})
})

test('the new copy is in the fallback and no fallback product carries a price', () => {
  // fallbackContent.js uses extensionless imports that only the bundler resolves, so read it as text.
  const source = readFileSync(new URL('../src/data/fallbackContent.js', import.meta.url), 'utf8')
  assert.match(source, /heroEyebrow: 'Elegant living, made comfy'/)
  assert.match(source, /heroTitle: 'Bring Out the Best in Every Space\.'/)
  assert.match(source, /brandPromise: 'Elegant living, made comfy'/)
  assert.deepEqual(products.map((product) => product.name), ['Alder Sofa Bed', 'Arlo Armchair', 'Arlo Sofa Leather 3-Seater', 'Elora Dining Set', 'Elora Dining Chair', 'Elora Dining Table'])
  for (const product of products) assert.equal('price' in product, false, product.name)
  // slugs never change with a rename: the fallback keeps the live URLs
  assert.deepEqual(products.map((product) => product.slug), [
    'alder-sofa-bed',
    'sierra-woven-sofa-armchair',
    'sierra-woven-sofa-3-seater',
    'aurelia-131-dining-set',
    'arden-dining-chair',
    'aurelia-131-sintered-stone-dining-table',
  ])
})

test("the owner's final copy is used exactly: subheadline, vision, LUVIN acrostic, SEO description", () => {
  assert.equal(heroDescription, 'Furniture, decor, and interior projects for every space, from homes and villas to apartments and offices. Elegant to look at, comfortable to live in.')
  assert.equal(vision, 'To be the partner that brings out the best in every space.')
  assert.deepEqual(mission, [
    "Listen first — Understand every client's needs, space, and lifestyle.",
    'Unite everything — Bring products, design, and projects together in one place.',
    'Value quality — Choose trusted materials and craftsmanship that last.',
    'Inspire every space — Create solutions for homes, apartments, villas, and offices.',
    'Nurture comfort — Make elegance feel easy, every single day.',
  ])
  assert.equal(mission.map((line) => splitInitial(line).initial).join(''), 'LUVIN')

  // the default SEO description is the subheadline, in the fallback and in index.html
  const fallback = readFileSync(new URL('../src/data/fallbackContent.js', import.meta.url), 'utf8')
  assert.match(fallback, /heroDescription,/)
  assert.match(fallback, /seoDefaultDescription: heroDescription,/)
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.equal(html.split(`content="${heroDescription}"`).length - 1, 2, 'description and og:description')
})

test('mission lines split into a gold letter, a bold phrase and a muted description, with no broken words', () => {
  const parts = mission.map((line) => splitMissionLine(line))
  assert.deepEqual(parts.map((part) => part.letter).join(''), 'LUVIN')
  assert.deepEqual(parts.map((part) => part.lead), ['Listen first', 'Unite everything', 'Value quality', 'Inspire every space', 'Nurture comfort'])
  assert.equal(parts[0].description, "Understand every client's needs, space, and lifestyle.")
  assert.equal(parts[4].description, 'Make elegance feel easy, every single day.')
  for (const [index, part] of parts.entries()) assert.equal(`${part.lead} — ${part.description}`, mission[index], 'nothing is lost or reflowed')
  // a line without the dash is all phrase; an en dash also splits
  assert.deepEqual(splitMissionLine('Just a phrase'), {letter: 'J', lead: 'Just a phrase', description: ''})
  assert.equal(splitMissionLine('Alpha – beta').description, 'beta')
  assert.deepEqual(splitMissionLine(''), {letter: '', lead: '', description: ''})
})

test('headline emphasis, contact prefill and contact detail formatting', () => {
  assert.deepEqual(splitEmphasis('Bring Out the Best in Every Space.', 'Every Space.'), {before: 'Bring Out the Best in ', emphasis: 'Every Space.', after: ''})
  assert.deepEqual(splitEmphasis('bring out the best in every space.', 'Every Space.'), {before: 'bring out the best in ', emphasis: 'every space.', after: ''})
  assert.deepEqual(splitEmphasis('A different headline', 'Every Space.'), {before: 'A different headline', emphasis: '', after: ''})
  assert.deepEqual(splitEmphasis(undefined, 'x'), {before: '', emphasis: '', after: ''})

  const villa = segmentContactMessage(findSegment('villa'))
  const office = segmentContactMessage(findSegment('office'))
  assert.equal(applyPrefill('', '', villa), villa, 'an empty box is filled')
  assert.equal(applyPrefill(villa, villa, office), office, 'the previous prefill is swapped')
  assert.equal(applyPrefill('I need a sofa', villa, office), 'I need a sofa', 'typed text is never overwritten')
  assert.equal(applyPrefill('  ', '', villa), villa)
  assert.equal(applyPrefill(villa, villa, ''), '', 'deselecting a chip clears its own prefill')

  assert.equal(formatWhatsAppDisplay('6282298887298'), '+62 822-9888-7298')
  assert.equal(formatWhatsAppDisplay('14155550132'), '+14155550132')
  assert.equal(formatWhatsAppDisplay(''), '')
  assert.equal(formatHours('08.00 - 17.00'), '08.00 – 17.00')
  assert.equal(formatHours(null), '')
  assert.equal(formatDeliveryArea('Indonesia'), 'Across Indonesia')
  assert.equal(formatDeliveryArea('Jakarta only'), 'Jakarta only')
})

test('the final hero copy wins over every retired source: Sanity/Supabase rows, caches, editor defaults', () => {
  const current = {
    heroEyebrow: 'Elegant living, made comfy', heroTitle: 'Bring Out the Best in Every Space.', heroDescription,
    vision, mission, segments,
  }
  // A row (or an old cached copy) carrying the retired hero copy
  const old = {
    heroEyebrow: 'Thoughtful furniture for the life within',
    heroTitle: 'Every Space Tells a Story.',
    heroDescription: 'We create timeless, comfortable pieces for the rooms where life unfolds—and the homes people love coming back to.',
    vision: 'To become the quiet, lasting presence in every home we help shape — furniture that feels less like a purchase, and more like it always belonged.',
    mission: ['Choosing honest materials and considered proportions over passing trends.', 'x', 'y'],
    heroImage: {url: 'https://x.supabase.co/keep.webp'},
  }
  const fixed = dropRetired(old, RETIRED_COPY.homepage, current)
  for (const key of ['heroEyebrow', 'heroTitle', 'heroDescription', 'vision', 'mission']) assert.deepEqual(fixed[key], current[key], key)
  assert.deepEqual(fixed.heroImage, old.heroImage, 'everything else is kept')
  // the owner's own wording is never touched
  const own = {heroTitle: 'Our own headline', heroEyebrow: 'Our badge', mission: ['Custom line']}
  assert.deepEqual(dropRetired(own, RETIRED_COPY.homepage, current), own)
  // settings
  const settings = dropRetired(
    {brandPromise: 'Stories of Living', seoDefaultTitle: 'Luvin Home — Thoughtful Furniture for Everyday Living', seoDefaultDescription: 'Discover timeless, comfortable furniture designed for the rooms where life unfolds.'},
    RETIRED_COPY.siteSettings,
    {brandPromise: 'Elegant living, made comfy', seoDefaultTitle: 'Luvin Home | Bring Out the Best in Every Space', seoDefaultDescription: heroDescription},
  )
  assert.deepEqual(settings, {brandPromise: 'Elegant living, made comfy', seoDefaultTitle: 'Luvin Home | Bring Out the Best in Every Space', seoDefaultDescription: heroDescription})

  // every place that supplies the hero uses the final copy and the cache key was bumped
  const fallback = readFileSync(new URL('../src/data/fallbackContent.js', import.meta.url), 'utf8')
  assert.match(fallback, /heroEyebrow: 'Elegant living, made comfy'/)
  assert.match(fallback, /heroTitle: 'Bring Out the Best in Every Space\.'/)
  const cms = readFileSync(new URL('../src/hooks/useCmsContent.js', import.meta.url), 'utf8')
  assert.match(cms, /luvin:cmsContent:v3/)
  assert.match(cms, /withCurrentCopy/)
  const editor = readFileSync(new URL('../src/admin/ContentPage.jsx', import.meta.url), 'utf8')
  assert.match(editor, /dropRetired\(saved, RETIRED_COPY\.homepage, hero\)/)
  assert.ok(!readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('Every Space Tells a Story'))
})

test('a stored WhatsApp message that still names a retired product is replaced by the current name', () => {
  assert.equal(
    askMessage({name: 'Arlo Armchair', whatsAppMessage: 'Hello Luvin Home, I would like to know more about the Sierra Woven Sofa - Armchair.'}),
    'Hello Luvin Home, I would like to ask about the Arlo Armchair.',
  )
  for (const stale of ['Aurelia 131 Dining Set', 'Arden Dining Chair', 'aurelia 131 sintered stone dining table']) {
    assert.ok(!askMessage({name: 'Elora X', whatsAppMessage: `Hello, about the ${stale}.`}).includes(stale.split(' ')[0]))
  }
  assert.equal(askMessage({name: 'Elora Dining Set', whatsAppMessage: 'Hello Luvin Home, I would like to know more about the Elora Dining Set.'}), 'Hello Luvin Home, I would like to know more about the Elora Dining Set.')
})

test('full-bleed overlay strength: 20-60 percent, default 40, in the editor, the server and the page', () => {
  for (const [input, expected] of [[undefined, 40], [null, 40], ['', 40], ['abc', 40], [40, 40], [20, 20], [60, 60], [10, 20], [0, 20], [90, 60], [33.4, 33], ['55', 55], [-5, 20]]) {
    assert.equal(overlayPercent(input), expected, String(input))
    assert.equal(heroOverlayValue(input), expected, `client ${String(input)}`)
  }
  assert.equal(validateHomepageInput({...valid(), heroOverlay: 25}).fields.heroOverlay, 25)
  assert.equal(validateHomepageInput({...valid()}).fields.heroOverlay, 40)
  assert.equal(validateHomepageInput({...valid(), heroOverlay: 999}).fields.heroOverlay, 60)
  assert.equal(homepageEditorView({heroOverlay: 30}).heroOverlay, 30)
  assert.equal(homepageEditorView({}).heroOverlay, null)
  const home = readFileSync(new URL('../src/pages/HomePage.jsx', import.meta.url), 'utf8')
  assert.match(home, /heroOverlayValue\(homepage\.heroOverlay\) \/ 100/)
})

test('inner pages share the 1200px container with the header, and the footer is tight', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.page-shell \{\s*@apply px-5 pb-16 sm:px-8 lg:pb-24;\s*padding-top: calc\(var\(--header-h\) \+ 2rem\);/)
  assert.match(css, /padding-top: calc\(var\(--header-h\) \+ 3\.5rem\);/)
  const nav = readFileSync(new URL('../src/components/Navbar.jsx', import.meta.url), 'utf8')
  assert.match(nav, /<nav className="safe-x px-5 py-3\.5 sm:px-8">\s*[\s\S]*?<div className="site-container/, 'the header container has the same outer padding as page sections')
  for (const page of ['ProductsPage', 'ProductDetailPage', 'ServicesPage', 'ServiceDetailPage', 'ContactPage']) {
    const source = readFileSync(new URL(`../src/pages/${page}.jsx`, import.meta.url), 'utf8')
    assert.match(source, /className="page-shell /, `${page} uses page-shell`)
    assert.match(source, /site-container/, `${page} uses the shared container`)
    assert.ok(!/pt-32 lg:pt-40/.test(source), `${page} has no old top padding`)
  }
  const footer = readFileSync(new URL('../src/components/Footer.jsx', import.meta.url), 'utf8')
  assert.match(footer, /px-5 py-12 text-umber sm:px-8 lg:py-\[4\.25rem\]/, '48px mobile / 68px desktop')
  const nav2 = readFileSync(new URL('../src/components/Navbar.jsx', import.meta.url), 'utf8')
  assert.match(nav2, /handleLogoClick/)
  assert.match(nav2, /pathname === "\/"/)
})

test('header dropdowns behave like a menu: one open at a time, hover intent, click, Escape, outside, route, keyboard', () => {
  const nav = readFileSync(new URL('../src/components/Navbar.jsx', import.meta.url), 'utf8')
  assert.match(nav, /HOVER_OPEN_MS = 150/)
  assert.match(nav, /HOVER_CLOSE_MS = 250/)
  assert.match(nav, /const \[openId, setOpenId\]/, 'one shared open id means one open dropdown at a time')
  assert.match(nav, /aria-expanded=\{open\}/)
  assert.match(nav, /aria-controls=\{panelId\}/)
  assert.match(nav, /event\.pointerType !== "mouse"/, 'hover opens only for a mouse, touch uses the click')
  assert.match(nav, /document\.addEventListener\("pointerdown", closeOnOutside\)/, 'click outside closes')
  assert.match(nav, /setOpenId\(null\);\s*\}, \[pathname\]\)/, 'a route change closes')
  assert.match(nav, /onClick=\{\(\) => \{ cancelTimer\(\); setOpenId\(null\); \}\}/, 'an item click closes')
  assert.match(nav, /event\.key === "Escape" && open[\s\S]*triggerRef\.current\?\.focus\(\)/, 'Escape closes and returns focus to the trigger')
  for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End']) assert.ok(nav.includes(`"${key}"`), key)
  assert.ok(!/group-hover:visible|group-focus-within:visible/.test(nav), 'no CSS-only hover state that can stay open')
})

test('hero style: arch or full-bleed, anything else falls back to arch, and it is saved with the rest', () => {
  assert.equal(validateHomepageInput({...valid(), heroStyle: 'fullbleed'}).fields.heroStyle, 'fullbleed')
  assert.equal(validateHomepageInput({...valid(), heroStyle: 'arch'}).fields.heroStyle, 'arch')
  for (const heroStyle of [undefined, '', 'banner', 'FULLBLEED', null, 3]) assert.equal(validateHomepageInput({...valid(), heroStyle}).fields.heroStyle, 'arch', String(heroStyle))
  assert.equal(homepageEditorView({heroStyle: 'fullbleed'}).heroStyle, 'fullbleed')
  assert.equal(homepageEditorView({heroStyle: 'weird'}).heroStyle, null)
})

test('editorial rhythm: one section padding, no scroll-snap, slow staggered reveal, no desktop chat bubble', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.section-shell \{\s*@apply px-5 py-20 sm:px-8 sm:py-24 lg:py-32;/, '80px mobile / 128px desktop')
  assert.match(css, /\.head-gap \{\s*margin-top: 1\.25rem;/)
  assert.match(css, /\.content-gap \{\s*margin-top: 3rem;/)
  assert.ok(!/scroll-snap/.test(css), 'no scroll-snap')
  assert.match(css, /translateY\(16px\)/)
  assert.match(css, /opacity 700ms ease-out calc\(var\(--i, 0\) \* 90ms\)/)
  assert.match(css, /\.media-zoom,\s*\.media-zoom-sm \{\s*transition: transform 700ms ease-out;/)
  assert.match(css, /\.group:hover \.media-zoom \{\s*transform: scale\(1\.03\);/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.fade-up,[\s\S]*opacity: 1;/, 'reduced motion shows everything at once')
  assert.match(css, /--header-h: 4\.5rem/)

  const home = readFileSync(new URL('../src/pages/HomePage.jsx', import.meta.url), 'utf8')
  assert.match(home, /min-h-\[calc\(100svh-var\(--header-h\)\)\]/, 'the hero is one full screen below the header')
  assert.match(home, /min-h-\[80svh\]/, 'the vision is a calm 80svh moment')
  assert.match(home, /heroStyle === "fullbleed"/)
  // A landscape photo in a tall arch is scaled to the frame's height, so it needs ~860px of width, not the frame's 416px.
  assert.match(home, /sizes="\(min-width: 1024px\) 860px, 170vw"/, 'the arch hero asks for a sharp enough file')

  const chat = readFileSync(new URL('../src/components/FloatingWhatsApp.jsx', import.meta.url), 'utf8')
  assert.match(chat, /lg:hidden/, 'the chat bar is for phones and tablets only')
  assert.ok(!/rounded-full/.test(chat), 'the round floating bubble is gone')
})

test('the design tokens and fonts are in place for public pages', () => {
  const tailwind = readFileSync(new URL('../tailwind.config.js', import.meta.url), 'utf8')
  for (const token of ['#F7F1E8', '#EFE5D6', '#2B1F18', '#B08D5F', '#7A5B34', '#DCCBB4', '#C9A97A', '#CBB9A3', '#F3EBDD', '#FFFCF7']) assert.ok(tailwind.includes(token), token)
  assert.match(tailwind, /display: \["Cormorant Garamond"/)
  assert.match(tailwind, /sans: \["Jost"/)
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /family=Cormorant\+Garamond/)
  assert.match(html, /family=Jost/)
  assert.ok(!html.includes('Playfair'), 'Playfair Display is gone')
})

test('wishlist, compare, projects and blog are hidden by switches, and their routes remain', () => {
  const features = readFileSync(new URL('../src/config/features.js', import.meta.url), 'utf8')
  assert.match(features, /SHOW_WISHLIST_COMPARE = false/)
  assert.match(features, /SHOW_PROJECTS_BLOG = false/)
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  for (const route of ['wishlist', 'compare', 'projects', 'projects/:slug', 'blog', 'blog/:slug']) assert.ok(app.includes(`path="${route}"`), `route ${route} is kept`)
})

test('Ask on WhatsApp: the product name, the product message, and the chosen colour', () => {
  assert.equal(askMessage({name: 'Arlo Armchair'}), 'Hello Luvin Home, I would like to ask about the Arlo Armchair.')
  assert.equal(askMessage({name: 'Arlo Armchair'}, 'Sand Beige'), "Hello Luvin Home, I would like to ask about the Arlo Armchair. I'm interested in the Sand Beige colour.")
  assert.equal(askMessage({name: 'Arlo Armchair', whatsAppMessage: 'Hello Luvin Home, I would like to know more about the Arlo Armchair.'}, ' Sand Beige '), "Hello Luvin Home, I would like to know more about the Arlo Armchair. I'm interested in the Sand Beige colour.")
  assert.equal(askMessage({whatsAppMessage: '  '}), 'Hello Luvin Home, I would like to ask about the product.')
})
