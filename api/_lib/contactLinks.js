const PHONE_SEPARATORS = /[\s().-]/g
const PHONE_RE = /^\+?\d{8,15}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const INQUIRY_STATUSES = ['new', 'contacted', 'closed']

export const isValidInquiryStatus = (value) => INQUIRY_STATUSES.includes(value)

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (value) => UUID_RE.test(String(value || ''))

/**
 * Digits for a wa.me link, or null when the contact is not a phone number.
 * Indonesian national numbers (08...) become 62...; +62, 0062 and 62 stay as is.
 * @param {string} contact
 */
export function whatsAppNumber(contact) {
  const compact = String(contact || '').trim().replace(PHONE_SEPARATORS, '')
  if (!PHONE_RE.test(compact)) return null
  let digits = compact.replace(/^\+/, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  else if (digits.startsWith('0')) digits = `62${digits.slice(1)}`
  return digits
}

/**
 * Link for replying to a customer: WhatsApp for a phone number, mailto for an email.
 * @param {{name?: string, contact?: string, service_name?: string|null}} inquiry
 * @returns {{kind: 'whatsapp'|'email', url: string}|null}
 */
export function replyLink(inquiry) {
  const contact = String(inquiry?.contact || '').trim()
  const name = String(inquiry?.name || '').trim()
  const digits = whatsAppNumber(contact)
  if (digits) {
    const about = inquiry.service_name ? ` about ${inquiry.service_name}` : ''
    const text = `Hi ${name || 'there'}, this is Luvin Home. Thank you for reaching out${about}.`
    return {kind: 'whatsapp', url: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`}
  }
  if (EMAIL_RE.test(contact)) {
    const subject = inquiry.service_name ? `Your enquiry about ${inquiry.service_name}` : 'Your enquiry to Luvin Home'
    return {kind: 'email', url: `mailto:${contact}?subject=${encodeURIComponent(subject)}`}
  }
  return null
}
