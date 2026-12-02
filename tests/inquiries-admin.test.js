import assert from 'node:assert/strict'
import test from 'node:test'
import dashboard from '../api/admin/dashboard.js'
import inquiries, {countByStatus, toDetail, toListItem} from '../api/admin/inquiries.js'
import {isUuid, isValidInquiryStatus, replyLink, whatsAppNumber} from '../api/_lib/contactLinks.js'
import {SESSION_COOKIE, signValue} from '../api/_lib/session.js'

Object.assign(process.env, {
  ADMIN_SESSION_SECRET: 'test-secret-that-is-longer-than-thirty-two-characters',
  ADMIN_ALLOWED_EMAILS: 'owner@example.com',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
})

const ID = '5571ed96-aa63-4fca-a2ca-7727fbcd66ed'
const row = {
  id: ID, created_at: '2026-11-27T11:23:10Z', type: 'service', name: 'Ayu', contact: '0812-3456-7890',
  message: 'Hello there', room_type: 'Living room', budget_range: '10-20 jt', service_name: 'Interior Design Consultation',
  service_slug: 'interior-design', reference_image_path: 'abc-photo.jpg', status: 'new',
}

function adminRequest({method = 'GET', url = '/api/admin/inquiries', body, headers = {}} = {}) {
  const token = signValue({email: 'owner@example.com', name: 'Owner', exp: Date.now() + 60_000})
  return {
    method, url, body,
    headers: {host: 'luvinhome.id', 'x-forwarded-proto': 'https', origin: 'https://luvinhome.id', cookie: `${SESSION_COOKIE}=${token}`, ...headers},
  }
}
const response = () => ({statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v }, end(v) { this.body = v ? JSON.parse(v) : undefined }})

async function withFetch(handler, fn) {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, options = {}) => { calls.push({url: String(url), options}); return handler(String(url), options) }
  try { await fn(calls) } finally { globalThis.fetch = original }
}
const ok = (body) => ({ok: true, status: 200, json: async () => body})

test('whatsAppNumber normalises Indonesian and international numbers, and rejects emails', () => {
  assert.equal(whatsAppNumber('0812-3456-7890'), '6281234567890')
  assert.equal(whatsAppNumber('+62 812 3456 7890'), '6281234567890')
  assert.equal(whatsAppNumber('6281234567890'), '6281234567890')
  assert.equal(whatsAppNumber('0062 812 3456 7890'), '6281234567890')
  assert.equal(whatsAppNumber('+1 (415) 555-0132'), '14155550132')
  assert.equal(whatsAppNumber('ayu@example.com'), null)
  assert.equal(whatsAppNumber('12345'), null)
})

test('replyLink gives WhatsApp for a phone, mailto for an email, null otherwise', () => {
  const wa = replyLink({name: 'Ayu', contact: '08123456789', service_name: 'Design'})
  assert.equal(wa.kind, 'whatsapp')
  assert.ok(wa.url.startsWith('https://wa.me/628123456789?text='))
  assert.match(decodeURIComponent(wa.url), /Hi Ayu, this is Luvin Home/)
  const mail = replyLink({name: 'Ayu', contact: 'ayu@example.com'})
  assert.equal(mail.kind, 'email')
  const gmail = new URL(mail.url)
  assert.equal(gmail.origin + gmail.pathname, 'https://mail.google.com/mail/')
  assert.equal(gmail.searchParams.get('view'), 'cm')
  assert.equal(gmail.searchParams.get('fs'), '1')
  assert.equal(gmail.searchParams.get('to'), 'ayu@example.com')
  assert.equal(gmail.searchParams.get('su'), 'Re: Luvin Home inquiry')
  assert.match(gmail.searchParams.get('body'), /^Hi Ayu,\n\nThank you for reaching out to Luvin Home\.\n\n$/)
  assert.ok(mail.mailto.startsWith('mailto:ayu@example.com?subject=Re%3A%20Luvin%20Home%20inquiry'))
  const tricky = replyLink({name: 'A&B #1', contact: 'a+b@example.com', service_name: 'Design & Build'})
  const url = new URL(tricky.url)
  assert.equal(url.searchParams.get('to'), 'a+b@example.com')
  assert.match(url.searchParams.get('body'), /^Hi A&B #1,\n\nThank you for reaching out to Luvin Home about Design & Build\./)
  assert.equal([...url.searchParams.keys()].join(','), 'view,fs,to,su,body')
  assert.equal(replyLink({name: 'Ayu', contact: 'not a contact'}), null)
})

test('status and id validation', () => {
  for (const status of ['new', 'contacted', 'closed']) assert.equal(isValidInquiryStatus(status), true)
  for (const status of ['', 'done', undefined, 'NEW']) assert.equal(isValidInquiryStatus(status), false)
  assert.equal(isUuid(ID), true)
  assert.equal(isUuid('1; drop table inquiries'), false)
  assert.equal(isUuid('eq.1&select=*'), false)
})

test('list and detail shapes expose no storage path', () => {
  const item = toListItem({...row, message: 'x'.repeat(300)})
  assert.equal(item.preview.length, 90)
  assert.equal(item.hasPhoto, true)
  assert.equal('reference_image_path' in item, false)
  const detail = toDetail(row, 'https://signed')
  assert.equal(detail.imageUrl, 'https://signed')
  assert.equal(detail.replies[0].kind, 'whatsapp')
  assert.equal('reference_image_path' in detail, false)
  assert.deepEqual(countByStatus([row, {...row, status: 'closed'}]), {all: 2, new: 1, contacted: 0, closed: 1})
})

test('inquiries endpoint requires a session', async () => {
  const res = response()
  await inquiries({method: 'GET', url: '/api/admin/inquiries', headers: {host: 'luvinhome.id'}}, res)
  assert.equal(res.statusCode, 401)
})

test('inquiries list returns rows and counts', async () => {
  await withFetch(() => ok([row]), async () => {
    const res = response()
    await inquiries(adminRequest(), res)
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.inquiries.length, 1)
    assert.equal(res.body.counts.new, 1)
  })
})

test('inquiry detail signs the photo for 5 minutes', async () => {
  await withFetch((url) => url.includes('/object/sign/') ? ok({signedURL: '/object/sign/inquiries/abc-photo.jpg?token=t'}) : ok([row]), async (calls) => {
    const res = response()
    await inquiries(adminRequest({url: `/api/admin/inquiries?id=${ID}`}), res)
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.inquiry.imageUrl, 'https://example.supabase.co/storage/v1/object/sign/inquiries/abc-photo.jpg?token=t')
    const sign = calls.find((call) => call.url.includes('/object/sign/'))
    assert.equal(JSON.parse(sign.options.body).expiresIn, 300)
  })
})

test('inquiry detail still opens when the photo cannot be signed', async () => {
  await withFetch((url) => url.includes('/object/sign/') ? {ok: false, status: 400, json: async () => ({})} : ok([row]), async () => {
    const res = response()
    await inquiries(adminRequest({url: `/api/admin/inquiries?id=${ID}`}), res)
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.inquiry.imageUrl, null)
    assert.equal(res.body.inquiry.hasPhoto, true)
  })
})

test('a malformed id never reaches the database', async () => {
  await withFetch(() => { throw new Error('should not be called') }, async (calls) => {
    const res = response()
    await inquiries(adminRequest({url: '/api/admin/inquiries?id=eq.1%26select%3D*'}), res)
    assert.equal(res.statusCode, 400)
    assert.equal(calls.length, 0)
  })
})

test('PATCH changes only the status, and rejects an unknown one', async () => {
  await withFetch(() => ok([{...row, status: 'contacted'}]), async (calls) => {
    const res = response()
    await inquiries(adminRequest({method: 'PATCH', url: `/api/admin/inquiries?id=${ID}`, body: {status: 'contacted', name: 'hacked'}}), res)
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.inquiry.status, 'contacted')
    assert.deepEqual(JSON.parse(calls[0].options.body), {status: 'contacted'})
    assert.ok(calls[0].url.endsWith(`?id=eq.${ID}`))
  })
  await withFetch(() => { throw new Error('should not be called') }, async () => {
    const res = response()
    await inquiries(adminRequest({method: 'PATCH', url: `/api/admin/inquiries?id=${ID}`, body: {status: 'deleted'}}), res)
    assert.equal(res.statusCode, 400)
  })
})

test('PATCH from a foreign origin is refused', async () => {
  const res = response()
  await inquiries(adminRequest({method: 'PATCH', url: `/api/admin/inquiries?id=${ID}`, body: {status: 'closed'}, headers: {origin: 'https://evil.example'}}), res)
  assert.equal(res.statusCode, 403)
})

test('DELETE is not allowed', async () => {
  const res = response()
  await inquiries(adminRequest({method: 'DELETE', url: `/api/admin/inquiries?id=${ID}`}), res)
  assert.equal(res.statusCode, 405)
})

test('dashboard function also serves categories, by path or resource', async () => {
  const collections = [{id: 'c2', type: 'collection', data: {name: 'Sofas', slug: 'sofas'}}, {id: 'c1', type: 'collection', data: {name: 'Chairs', slug: 'chairs'}}]
  for (const url of ['/api/admin/categories', '/api/admin/dashboard?resource=categories']) {
    await withFetch(() => ok(collections), async () => {
      const res = response()
      await dashboard(adminRequest({url}), res)
      assert.equal(res.statusCode, 200)
      assert.deepEqual(res.body.categories.map((c) => c.name), ['Chairs', 'Sofas'])
    })
  }
  await withFetch(() => ok([]), async () => {
    const res = response()
    await dashboard(adminRequest({url: '/api/admin/dashboard'}), res)
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.totalProducts, 0)
  })
})
