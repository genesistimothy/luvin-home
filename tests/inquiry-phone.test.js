import assert from 'node:assert/strict'
import test from 'node:test'
import handler, {validateInquiry} from '../api/inquiries.js'
import {toDetail, toListItem} from '../api/admin/inquiries.js'
import {inquiryWhatsAppNumber, replyLinks} from '../api/_lib/contactLinks.js'
import {buildInquiryEmail} from '../api/_lib/notify.js'

const valid = {type: 'contact', name: 'Ayu', contact: 'ayu@example.com', message: 'Hello'}
const row = {
  id: '5571ed96-aa63-4fca-a2ca-7727fbcd66ed', created_at: '2026-11-30T08:47:30Z', type: 'contact', name: 'Ayu',
  contact: 'ayu@example.com', phone: '0812-3456-7890', message: 'Hello', status: 'new',
}

test('a phone number is stored in its own field, not in the message', () => {
  const {inquiry, errors} = validateInquiry({...valid, phone: ' 0812-3456-7890 '})
  assert.equal(errors, undefined)
  assert.equal(inquiry.phone, '0812-3456-7890')
  assert.equal(inquiry.message, 'Hello')
})

test('no phone means no phone key at all, so the insert works before the column exists', () => {
  for (const phone of [undefined, '', '   ']) {
    const {inquiry} = validateInquiry({...valid, phone})
    assert.equal('phone' in inquiry, false)
  }
})

test('the phone is validated with the same separators the form accepts', () => {
  for (const phone of ['08123456789', '+62 812-3456-7890', '(0812) 3456.7890', '+1 (415) 555-0132']) {
    assert.equal(validateInquiry({...valid, phone}).errors, undefined, phone)
  }
  for (const phone of ['abc', '123', '0812 3456 789x', '<script>', '1'.repeat(16)]) {
    assert.deepEqual(validateInquiry({...valid, phone}).errors, ['Phone number must be valid.'], phone)
  }
})

test('an over-long phone is cut at 40 characters before validation', () => {
  assert.deepEqual(validateInquiry({...valid, phone: '0'.repeat(80)}).errors, ['Phone number must be valid.'])
})

test('WhatsApp number: the separate phone wins, then a phone-like contact', () => {
  assert.equal(inquiryWhatsAppNumber({contact: 'ayu@example.com', phone: '0812-3456-7890'}), '6281234567890')
  assert.equal(inquiryWhatsAppNumber({contact: '0811 222 3333', phone: '0812-3456-7890'}), '6281234567890')
  assert.equal(inquiryWhatsAppNumber({contact: '0811 222 3333'}), '628112223333')
  assert.equal(inquiryWhatsAppNumber({contact: 'ayu@example.com', phone: null}), null)
  assert.equal(inquiryWhatsAppNumber({contact: 'ayu@example.com', phone: 'garbage'}), null)
})

test('replies: WhatsApp first and primary, Gmail second, when both exist', () => {
  const links = replyLinks(row)
  assert.deepEqual(links.map((link) => link.kind), ['whatsapp', 'email'])
  assert.ok(links[0].url.startsWith('https://wa.me/6281234567890?text='))
  assert.equal(new URL(links[1].url).searchParams.get('to'), 'ayu@example.com')
  assert.ok(links[1].mailto.startsWith('mailto:ayu@example.com'))
})

test('replies: email only, phone only, and neither', () => {
  assert.deepEqual(replyLinks({...row, phone: null}).map((link) => link.kind), ['email'])
  assert.deepEqual(replyLinks({...row, contact: '0811 222 3333', phone: null}).map((link) => link.kind), ['whatsapp'])
  assert.deepEqual(replyLinks({name: 'X', contact: 'nothing'}), [])
})

test('admin list and detail expose the phone and the reply list', () => {
  assert.equal(toListItem(row).phone, '0812-3456-7890')
  assert.equal(toListItem({...row, phone: undefined}).phone, null)
  const detail = toDetail(row, null)
  assert.equal(detail.phone, '0812-3456-7890')
  assert.deepEqual(detail.replies.map((link) => link.kind), ['whatsapp', 'email'])
  assert.equal('reply' in detail, false)
})

test('the email shows the phone and puts the WhatsApp link on it', () => {
  const {text, html} = buildInquiryEmail(row)
  assert.ok(text.includes('Contact: ayu@example.com'))
  assert.ok(text.includes('Phone: 0812-3456-7890'))
  assert.ok(text.includes('WhatsApp: https://wa.me/6281234567890'))
  assert.ok(html.includes('0812-3456-7890<br><a href="https://wa.me/6281234567890"'))
  assert.ok(!html.includes('ayu@example.com<br><a href="https://wa.me'), 'link is on the phone row, not the email row')
})

test('without a phone the email behaves as before', () => {
  const {text} = buildInquiryEmail({...row, phone: null})
  assert.ok(!text.includes('Phone:'))
  assert.ok(!text.includes('wa.me'))
  const phoneContact = buildInquiryEmail({...row, contact: '0811 222 3333', phone: null})
  assert.ok(phoneContact.text.includes('WhatsApp: https://wa.me/628112223333'))
})

test('the phone is HTML-escaped in the email', () => {
  const {html} = buildInquiryEmail({...row, phone: '<b>1</b>'})
  assert.ok(!html.includes('<b>1</b>'))
  assert.ok(html.includes('&lt;b&gt;1&lt;/b&gt;'))
})

test('the endpoint stores the phone separately and rejects a bad one', async () => {
  const original = globalThis.fetch
  const keys = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'TURNSTILE_SECRET_KEY', 'RESEND_API_KEY', 'INQUIRY_NOTIFY_TO', 'VERCEL_ENV', 'NODE_ENV']
  const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]))
  Object.assign(process.env, {SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service', NODE_ENV: 'test'})
  for (const key of ['TURNSTILE_SECRET_KEY', 'RESEND_API_KEY', 'INQUIRY_NOTIFY_TO', 'VERCEL_ENV']) delete process.env[key]
  const bodies = []
  globalThis.fetch = async (url, options) => { bodies.push(JSON.parse(options.body)); return {ok: true, status: 201, json: async () => [{...row}]} }
  const respond = () => ({statusCode: 200, headers: {}, setHeader() {}, end(value) { this.body = JSON.parse(value) }})
  try {
    const good = respond()
    await handler({method: 'POST', headers: {}, body: {...valid, phone: '0812-3456-7890'}}, good)
    assert.equal(good.statusCode, 201)
    assert.equal(bodies[0].phone, '0812-3456-7890')
    assert.equal(bodies[0].message, 'Hello')

    const bad = respond()
    await handler({method: 'POST', headers: {}, body: {...valid, phone: 'abc'}}, bad)
    assert.equal(bad.statusCode, 400)
    assert.equal(bodies.length, 1, 'a rejected request never reaches the database')
  } finally {
    globalThis.fetch = original
    for (const key of keys) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key] }
  }
})
