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
 * Digits for WhatsApp: the separate phone number first, else a contact that is itself a phone.
 * @param {{phone?: string|null, contact?: string}} inquiry
 */
export const inquiryWhatsAppNumber = (inquiry) => whatsAppNumber(inquiry?.phone) || whatsAppNumber(inquiry?.contact)

/**
 * Ways to reply to a customer, best first: WhatsApp (from the phone number) when there is a
 * number, then Gmail compose (plus a mailto fallback) when the contact is an email.
 * @param {{name?: string, contact?: string, phone?: string|null, service_name?: string|null}} inquiry
 * @returns {Array<{kind: 'whatsapp'|'email', url: string, mailto?: string}>}
 */
export function replyLinks(inquiry) {
  /** @type {Array<{kind: 'whatsapp'|'email', url: string, mailto?: string}>} */
  const links = []
  const contact = String(inquiry?.contact || '').trim()
  const name = String(inquiry?.name || '').trim()
  const digits = inquiryWhatsAppNumber(inquiry)
  if (digits) {
    const about = inquiry.service_name ? ` about ${inquiry.service_name}` : ''
    const text = `Hi ${name || 'there'}, this is Luvin Home. Thank you for reaching out${about}.`
    links.push({kind: 'whatsapp', url: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`})
  }
  if (EMAIL_RE.test(contact)) {
    const subject = 'Re: Luvin Home inquiry'
    const about = inquiry.service_name ? ` about ${inquiry.service_name}` : ''
    const body = `Hi ${name || 'there'},\n\nThank you for reaching out to Luvin Home${about}.\n\n`
    const to = encodeURIComponent(contact)
    // Gmail compose in the browser is primary (a mailto: link only opens an app picker on a
    // browser-Gmail setup); mailto stays as the fallback for people with a desktop mail app.
    links.push({
      kind: 'email',
      url: `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      mailto: `mailto:${contact}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    })
  }
  return links
}

/** The best single way to reply, or null. */
export const replyLink = (inquiry) => replyLinks(inquiry)[0] || null
