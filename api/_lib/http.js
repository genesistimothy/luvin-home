export function json(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

export function redirect(res, location, status = 302) {
  res.statusCode = status
  res.setHeader('Location', location)
  res.setHeader('Cache-Control', 'no-store')
  res.end()
}

/**
 * Decode a percent-encoded value without letting malformed input throw.
 * A cookie of `x=%` used to raise URIError inside the handler and turn the
 * request into a 500.
 * @param {string} value
 */
const decode = (value) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function parseCookies(header = '') {
  /** @type {Record<string, string>} */
  const cookies = {}
  for (const part of String(header || '').split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const index = trimmed.indexOf('=')
    if (index < 1) continue
    cookies[decode(trimmed.slice(0, index))] = decode(trimmed.slice(index + 1))
  }
  return cookies
}

export async function readJson(req, maxBytes = 128_000) {
  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > maxBytes) throw new Error('Request body is too large.')
    return JSON.parse(req.body.toString('utf8'))
  }
  if (req.body && typeof req.body === 'object') {
    if (Buffer.byteLength(JSON.stringify(req.body)) > maxBytes) throw new Error('Request body is too large.')
    return req.body
  }
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body) > maxBytes) throw new Error('Request body is too large.')
    return JSON.parse(req.body)
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBytes) throw new Error('Request body is too large.')
    chunks.push(chunk)
  }
  if (!chunks.length) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function requestOrigin(req) {
  const protocol = req.headers['x-forwarded-proto'] || (req.socket?.encrypted ? 'https' : 'http')
  const host = req.headers['x-forwarded-host'] || req.headers.host
  return `${protocol}://${host}`
}

/**
 * Public origins the site is served from. Listed explicitly so the allowlist
 * does not depend on which domain Vercel marks as the production URL (that
 * value can change, and only applies to builds made after the change).
 */
export const PUBLIC_ORIGINS = [
  'https://luvinhome.id',
  'https://www.luvinhome.id',
  'https://luvin-home.vercel.app',
]

/**
 * Origins this deployment trusts for state-changing browser requests.
 *
 * The fixed public origins above plus Vercel's server-set environment (never
 * request headers): a caller can forge Origin, Host and X-Forwarded-* but
 * cannot set VERCEL_URL. The Vercel values are extra entries, so a preview
 * deployment still accepts its own URL.
 */
export function trustedOrigins() {
  const fromVercel = [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL]
    .filter(Boolean)
    .map((value) => `https://${String(value).replace(/^https?:\/\//, '').replace(/\/.*$/, '')}`)
  return [...new Set([...PUBLIC_ORIGINS, ...fromVercel])]
}

export function isTrustedOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return false
  if (trustedOrigins().includes(origin)) return true
  // Local development has no Vercel metadata: fall back to the request's own origin.
  const onVercel = Boolean(process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL)
  return !onVercel && origin === requestOrigin(req)
}
