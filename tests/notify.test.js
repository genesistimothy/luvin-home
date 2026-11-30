import assert from 'node:assert/strict'
import test from 'node:test'
import handler from '../api/inquiries.js'
import {buildInquiryEmail, notifyRecipients, sendInquiryNotification} from '../api/_lib/notify.js'

const ID = '5571ed96-aa63-4fca-a2ca-7727fbcd66ed'
const inquiry = {
  id: ID, created_at: '2026-11-30T08:47:30Z', type: 'service', name: 'Ayu Lestari', contact: '0812-3456-7890',
  message: 'We are renovating.\nPlease call after 5pm.', room_type: 'Living room', budget_range: 'Rp 10-20 juta',
  service_name: 'Interior Design Consultation', reference_image_path: 'abc-photo.jpg',
}
const env = {
  RESEND_API_KEY: 're_test_key',
  INQUIRY_NOTIFY_TO: 'a@example.com, b@example.com ,not-an-email, c@example.com,d@example.com',
}

const okResponse = {ok: true, status: 200, json: async () => ({id: 'email_1'})}

test('recipients are split, trimmed and filtered to valid emails', () => {
  assert.deepEqual(notifyRecipients(env), ['a@example.com', 'b@example.com', 'c@example.com', 'd@example.com'])
  assert.deepEqual(notifyRecipients({}), [])
})

test('the email carries every field, a WhatsApp link, the admin link and a photo note', () => {
  const {subject, text, html} = buildInquiryEmail(inquiry)
  assert.equal(subject, 'New inquiry: Ayu Lestari (service request)')
  for (const part of ['Service request', 'Ayu Lestari', '0812-3456-7890', 'Interior Design Consultation', 'Living room', 'Rp 10-20 juta', '30 Nov 2026, 15:47 WIB', 'Please call after 5pm.']) {
    assert.ok(text.includes(part), `text has ${part}`)
    assert.ok(html.includes(part), `html has ${part}`)
  }
  assert.ok(text.includes('WhatsApp: https://wa.me/6281234567890'))
  assert.ok(html.includes('href="https://wa.me/6281234567890"'))
  assert.ok(text.includes('https://luvinhome.id/admin/inquiries/' + ID))
  assert.ok(html.includes('href="https://luvinhome.id/admin/inquiries/' + ID + '"'))
  assert.ok(text.includes('has a reference photo'))
  assert.ok(html.includes('has a reference photo'))
  assert.ok(!html.includes('abc-photo.jpg') && !text.includes('abc-photo.jpg'), 'no storage path in the email')
})

test('an email contact gets no WhatsApp link, and no photo note when there is no photo', () => {
  const {text, html} = buildInquiryEmail({...inquiry, type: 'contact', contact: 'ayu@example.com', service_name: null, room_type: null, budget_range: null, reference_image_path: null})
  assert.ok(!text.includes('wa.me') && !html.includes('wa.me'))
  assert.ok(!text.includes('reference photo') && !html.includes('reference photo'))
  assert.ok(!text.includes('Room type') && !text.includes('Budget') && !text.includes('Service:'))
  assert.ok(text.includes('ayu@example.com'))
})

test('customer text is HTML-escaped and cannot break out of the email', () => {
  const evil = '<script>alert(1)</script><img src=x onerror=alert(2)> "quoted" & \'single\''
  const {html, subject} = buildInquiryEmail({...inquiry, name: evil, message: evil, service_name: evil, contact: evil})
  assert.ok(!html.includes('<script>'))
  assert.ok(!html.includes('<img'))
  assert.ok(html.includes('&lt;script&gt;'))
  assert.ok(html.includes('&amp;'))
  assert.ok(!/[\r\n]/.test(subject))
  const crlf = buildInquiryEmail({...inquiry, name: 'Ayu\r\nBcc: attacker@example.com'})
  assert.ok(!/[\r\n]/.test(crlf.subject))
})

test('one request to Resend with all four recipients, the key, an idempotency key and a timeout', async () => {
  const calls = []
  const result = await sendInquiryNotification(inquiry, {env, fetch: async (url, options) => { calls.push({url, options}); return okResponse }})
  assert.deepEqual(result, {sent: true})
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.resend.com/emails')
  assert.equal(calls[0].options.method, 'POST')
  assert.equal(calls[0].options.headers.Authorization, 'Bearer re_test_key')
  assert.equal(calls[0].options.headers['Idempotency-Key'], `inquiry-${ID}`)
  assert.ok(calls[0].options.signal instanceof globalThis.AbortSignal)
  const body = JSON.parse(calls[0].options.body)
  assert.equal(body.from, 'Luvin Home <notifications@luvinhome.id>')
  assert.deepEqual(body.to, ['a@example.com', 'b@example.com', 'c@example.com', 'd@example.com'])
  assert.ok(body.subject && body.html && body.text)
  assert.equal('bcc' in body, false)
})

test('without a key or recipients nothing is sent', async () => {
  const fetch = async () => { throw new Error('must not be called') }
  assert.deepEqual(await sendInquiryNotification(inquiry, {env: {INQUIRY_NOTIFY_TO: 'a@example.com'}, fetch}), {sent: false, reason: 'not configured'})
  assert.deepEqual(await sendInquiryNotification(inquiry, {env: {RESEND_API_KEY: 'k'}, fetch}), {sent: false, reason: 'not configured'})
})

test('a Resend error, a network error and a timeout never throw and never leak customer data', async () => {
  const bad = await sendInquiryNotification(inquiry, {env, fetch: async () => ({ok: false, status: 422, json: async () => ({message: 'Ayu Lestari 0812'})})})
  assert.deepEqual(bad, {sent: false, reason: 'resend responded 422'})
  const down = await sendInquiryNotification(inquiry, {env, fetch: async () => { throw new TypeError('fetch failed Ayu') }})
  assert.deepEqual(down, {sent: false, reason: 'network error'})
  const slow = await sendInquiryNotification(inquiry, {env, fetch: async () => { throw Object.assign(new Error('x'), {name: 'TimeoutError'}) }})
  assert.deepEqual(slow, {sent: false, reason: 'timeout'})
})

// The whole endpoint: the customer's request succeeds whatever happens to the email.
async function submit(resendBehaviour, extraEnv = env) {
  const saved = {...inquiry, reference_image_path: null}
  const original = globalThis.fetch
  const originalEnv = {}
  const calls = []
  const keys = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'TURNSTILE_SECRET_KEY', 'VERCEL_ENV', 'NODE_ENV', 'RESEND_API_KEY', 'INQUIRY_NOTIFY_TO']
  for (const key of keys) originalEnv[key] = process.env[key]
  Object.assign(process.env, {SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service', ...extraEnv})
  delete process.env.TURNSTILE_SECRET_KEY
  process.env.NODE_ENV = 'test'
  delete process.env.VERCEL_ENV
  if (!extraEnv.RESEND_API_KEY) delete process.env.RESEND_API_KEY
  globalThis.fetch = async (url) => {
    calls.push(String(url))
    if (String(url).includes('supabase.co')) return {ok: true, status: 201, json: async () => [saved]}
    return resendBehaviour()
  }
  const res = {statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v }, end(v) { this.body = JSON.parse(v) }}
  const originalError = console.error
  const logged = []
  console.error = (...args) => logged.push(args.join(' '))
  try {
    await handler({method: 'POST', headers: {}, body: {type: 'contact', name: 'Ayu', contact: 'ayu@example.com', message: 'Hello'}}, res)
  } finally {
    globalThis.fetch = original
    console.error = originalError
    for (const key of keys) { if (originalEnv[key] === undefined) delete process.env[key]; else process.env[key] = originalEnv[key] }
  }
  return {res, calls, logged}
}

test('endpoint: saves, emails once, answers 201', async () => {
  const {res, calls} = await submit(() => okResponse)
  assert.equal(res.statusCode, 201)
  assert.equal(calls.filter((url) => url.includes('resend.com')).length, 1)
})

test('endpoint: a failing Resend still answers 201 and logs only the reason', async () => {
  const {res, logged} = await submit(() => ({ok: false, status: 500, json: async () => ({})}))
  assert.equal(res.statusCode, 201)
  assert.deepEqual(logged, ['Inquiry notification not sent: resend responded 500'])
})

test('endpoint: a throwing Resend call still answers 201', async () => {
  const {res} = await submit(() => { throw new Error('boom') })
  assert.equal(res.statusCode, 201)
})

test('endpoint: not configured means no email call and no log', async () => {
  const {res, calls, logged} = await submit(() => okResponse, {})
  assert.equal(res.statusCode, 201)
  assert.equal(calls.filter((url) => url.includes('resend.com')).length, 0)
  assert.deepEqual(logged, [])
})
