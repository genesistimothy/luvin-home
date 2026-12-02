import { json, readJson } from './_lib/http.js'
import { sendInquiryNotification } from './_lib/notify.js'
import { insertInquiry } from './_lib/supabase.js'
import { verifyTurnstile } from './_lib/turnstile.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?\d{8,15}$/
const IMAGE_PATH_RE = /^[a-zA-Z0-9._-]{1,200}$/

const string = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

export function validateInquiry(body) {
  const type = ['service', 'contact'].includes(body.type) ? body.type : 'contact'
  const name = string(body.name, 120)
  const contact = string(body.contact, 160)
  const phone = string(body.phone, 40)
  const message = string(body.message, 1500)
  const roomType = string(body.roomType, 60)
  const budgetRange = string(body.budgetRange, 60)
  const serviceName = string(body.serviceName, 160)
  const serviceSlug = string(body.serviceSlug, 96)
  const referenceImagePath = string(body.referenceImagePath, 200)
  const honeypot = string(body.company, 200)

  const errors = []
  if (honeypot) errors.push('Invalid submission.')
  if (!name) errors.push('Name is required.')
  const normalizedContact = contact.replace(/[\s-]/g, '')
  if (!contact || !(EMAIL_RE.test(contact) || PHONE_RE.test(normalizedContact))) {
    errors.push('Contact must be a valid email or phone number.')
  }
  // Same separators the form accepts: spaces, dashes, dots and parentheses.
  if (phone && !PHONE_RE.test(phone.replace(/[\s().-]/g, ''))) errors.push('Phone number must be valid.')
  if (type === 'service' && !serviceSlug) errors.push('Invalid service.')
  if (referenceImagePath && !IMAGE_PATH_RE.test(referenceImagePath)) errors.push('Invalid reference image.')
  if (errors.length) return { errors }

  const inquiry = {
    type,
    name,
    contact,
    message,
    room_type: roomType || null,
    budget_range: budgetRange || null,
    service_name: serviceName || null,
    service_slug: serviceSlug || null,
    reference_image_path: referenceImagePath || null,
    // Only sent when there is one, so a form without a phone number keeps working even if the
    // `phone` column has not been added to the database yet.
    ...(phone ? { phone } : {}),
  }
  return { inquiry }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' })
  try {
    const body = await readJson(req)
    const turnstile = await verifyTurnstile(req, body.turnstileToken)
    if (!turnstile.ok) {
      return json(res, turnstile.status, {
        error: turnstile.status === 503 ? 'Verification is temporarily unavailable.' : 'Please complete the verification.',
      })
    }
    const { inquiry, errors } = validateInquiry(body)
    if (errors) return json(res, 400, { error: errors.join(' ') })

    const saved = await insertInquiry(inquiry)

    // The inquiry is saved; telling the owners is best effort and can never fail the request.
    if (saved?.id) {
      const outcome = await sendInquiryNotification(saved).catch(() => ({ sent: false, reason: 'unexpected error' }))
      if (!outcome.sent && outcome.reason !== 'not configured') console.error(`Inquiry notification not sent: ${outcome.reason}`)
    }
    return json(res, 201, { ok: true })
  } catch {
    return json(res, 500, { error: 'Failed to send request.' })
  }
}
