import {inquiryWhatsAppNumber, whatsAppNumber} from './contactLinks.js'

const SITE_ORIGIN = 'https://luvinhome.id'
const DEFAULT_FROM = 'Luvin Home <notifications@luvinhome.id>'
const RESEND_URL = 'https://api.resend.com/emails'
const SEND_TIMEOUT_MS = 4000
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

/** One line, no control characters: safe inside a subject. */
const oneLine = (value, max) => Array.from(String(value ?? ''), (char) => (char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127 ? ' ' : char))
  .join('')
  .replace(/ {2,}/g, ' ')
  .trim()
  .slice(0, max)

const formatTime = (value) => `${new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta',
}).format(new Date(value))} WIB`

/** Recipients from INQUIRY_NOTIFY_TO (comma-separated); entries that are not emails are dropped. */
export function notifyRecipients(env = process.env) {
  return String(env.INQUIRY_NOTIFY_TO || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => EMAIL_RE.test(entry))
}

/**
 * Subject, plain text and HTML for one new inquiry. Every customer-supplied value is escaped
 * in the HTML. The photo itself is never attached: the email only says one exists.
 * @param {{id: string, created_at: string, type: string, name: string, contact: string, phone?: string|null, message?: string,
 *   room_type?: string|null, budget_range?: string|null, service_name?: string|null, reference_image_path?: string|null}} inquiry
 */
export function buildInquiryEmail(inquiry) {
  const isService = inquiry.type === 'service'
  const typeLabel = isService ? 'Service request' : 'Contact message'
  const subject = `New inquiry: ${oneLine(inquiry.name, 80)} (${isService ? 'service request' : 'contact message'})`
  const adminUrl = `${SITE_ORIGIN}/admin/inquiries/${encodeURIComponent(inquiry.id)}`
  // WhatsApp from the separate phone number first, else from a contact that is itself a number.
  const digits = inquiryWhatsAppNumber(inquiry)
  const whatsAppUrl = digits ? `https://wa.me/${digits}` : null
  const whatsAppRow = whatsAppNumber(inquiry.phone) ? 'Phone' : 'Contact'
  const hasPhoto = Boolean(inquiry.reference_image_path)
  const received = formatTime(inquiry.created_at)

  const rows = [
    ['Type', typeLabel],
    ['Name', inquiry.name],
    ['Contact', inquiry.contact],
    ['Phone', inquiry.phone],
    ['Service', inquiry.service_name],
    ['Room type', inquiry.room_type],
    ['Budget', inquiry.budget_range],
    ['Received', received],
  ].filter(([, value]) => value)

  const text = [
    'New inquiry on luvinhome.id',
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    ...(whatsAppUrl ? [`WhatsApp: ${whatsAppUrl}`] : []),
    '',
    'Message:',
    inquiry.message || '(no message)',
    '',
    ...(hasPhoto ? ['This inquiry has a reference photo. View it in the admin.', ''] : []),
    `Open in admin: ${adminUrl}`,
  ].join('\n')

  const cell = 'padding:8px 0;border-top:1px solid #e7d6c0;font-size:14px;vertical-align:top;'
  const label = 'padding:8px 16px 8px 0;border-top:1px solid #e7d6c0;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8a7466;vertical-align:top;white-space:nowrap;'
  const link = 'color:#b86f4d;font-weight:600;'
  const htmlRows = rows.map(([name, value]) => {
    const shown = name === whatsAppRow && whatsAppUrl
      ? `${escapeHtml(value)}<br><a href="${escapeHtml(whatsAppUrl)}" style="${link}">Chat on WhatsApp</a>`
      : escapeHtml(value)
    return `<tr><td style="${label}">${escapeHtml(name)}</td><td style="${cell}">${shown}</td></tr>`
  }).join('')

  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f8f4ed;font-family:Arial,Helvetica,sans-serif;color:#261b14;">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff9f0;border:1px solid #e7d6c0;border-radius:14px;padding:28px;">
<tr><td>
<p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.2em;color:#b86f4d;">LUVIN HOME</p>
<h1 style="margin:0 0 18px;font-family:Georgia,serif;font-size:24px;font-weight:500;color:#3e2c23;">New inquiry from ${escapeHtml(oneLine(inquiry.name, 80))}</h1>
<table role="presentation" width="100%" style="border-collapse:collapse;">${htmlRows}</table>
<p style="margin:22px 0 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8a7466;">Message</p>
<p style="margin:0;font-size:14px;line-height:1.65;white-space:pre-wrap;">${escapeHtml(inquiry.message || '(no message)')}</p>
${hasPhoto ? '<p style="margin:18px 0 0;font-size:13px;color:#705d50;">This inquiry has a reference photo. View it in the admin.</p>' : ''}
<p style="margin:26px 0 0;"><a href="${escapeHtml(adminUrl)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#3e2c23;color:#fff9f0;font-size:14px;font-weight:600;text-decoration:none;">Open in admin</a></p>
</td></tr></table></body></html>`

  return {subject, text, html}
}

/**
 * Sends one email to every recipient in INQUIRY_NOTIFY_TO through Resend. Never throws and never
 * logs customer data: a customer's inquiry is already saved, so a mail problem must not reach them.
 * Not configured (no key or no recipients) is a quiet skip.
 * @returns {Promise<{sent: boolean, reason?: string}>}
 */
export async function sendInquiryNotification(inquiry, deps = {}) {
  const env = deps.env || process.env
  const key = env.RESEND_API_KEY
  const to = notifyRecipients(env)
  if (!key || !to.length) return {sent: false, reason: 'not configured'}

  try {
    const {subject, text, html} = buildInquiryEmail(inquiry)
    const response = await (deps.fetch || globalThis.fetch)(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        // A retry of the same inquiry can never send a second email.
        'Idempotency-Key': `inquiry-${inquiry.id}`,
      },
      body: JSON.stringify({from: env.INQUIRY_NOTIFY_FROM || DEFAULT_FROM, to, subject, html, text}),
      signal: globalThis.AbortSignal.timeout(SEND_TIMEOUT_MS),
    })
    return response.ok ? {sent: true} : {sent: false, reason: `resend responded ${response.status}`}
  } catch (error) {
    return {sent: false, reason: error?.name === 'TimeoutError' ? 'timeout' : 'network error'}
  }
}
