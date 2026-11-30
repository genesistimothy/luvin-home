import { randomUUID } from 'node:crypto'

const BUCKET = 'inquiries'

const config = () => {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase is not configured.')
  return { url: url.replace(/\/$/, ''), key }
}

const request = async (path, options = {}) => {
  const { url, key } = config()
  const response = await fetch(`${url}${path}`, {
    ...options,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...options.headers },
  })
  if (!response.ok) {
    const error = /** @type {Error & {status?: number}} */ (new Error(`Supabase request failed with ${response.status}.`))
    error.status = response.status
    throw error
  }
  return response
}

/** @param {{type?: string, status?: string}} [options] */
export async function contentRows({type, status} = {}) {
  const params = new URLSearchParams({select: '*', order: 'display_order.asc'})
  if (type) params.set('type', `eq.${type}`)
  if (status) params.set('status', `eq.${status}`)
  const response = await request(`/rest/v1/content?${params}`)
  return response.json()
}

export async function contentRow(id) {
  const response = await request(`/rest/v1/content?select=*&id=eq.${encodeURIComponent(id)}`)
  const rows = await response.json()
  return rows[0] || null
}

export async function saveContentRow(row) {
  await request('/rest/v1/content?on_conflict=id', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal'},
    body: JSON.stringify([row]),
  })
}

export async function patchContentRow(id, patch) {
  await request(`/rest/v1/content?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {'Content-Type': 'application/json', Prefer: 'return=minimal'},
    body: JSON.stringify({...patch, updated_at: new Date().toISOString()}),
  })
}

/** The product row that already carries this ERP product id, if any. */
export async function contentRowByErpId(erpProdukId) {
  const params = new URLSearchParams({select: '*', type: 'eq.product', limit: '1'})
  params.set('data->erp->>produkId', `eq.${erpProdukId}`)
  const response = await request(`/rest/v1/content?${params}`)
  const rows = await response.json()
  return rows[0] || null
}

/** The erpProdukId of every product row that is linked to the ERP. Read-only. */
export async function contentErpProdukIds() {
  const params = new URLSearchParams({select: 'produkId:data->erp->>produkId', type: 'eq.product'})
  params.set('data->erp->>produkId', 'not.is.null')
  const response = await request(`/rest/v1/content?${params}`)
  const rows = await response.json()
  return rows.map((row) => row.produkId).filter(Boolean)
}

/**
 * Insert a row unless its id exists. True when a row was inserted. A taken
 * (type, slug) still throws with status 409.
 */
export async function insertContentRowIfAbsent(row) {
  const response = await request('/rest/v1/content?on_conflict=id', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=representation'},
    body: JSON.stringify([row]),
  })
  const rows = await response.json()
  return rows.length > 0
}

/**
 * Patch a row only if nobody changed it since it was read (compare-and-set on
 * updated_at). True when the patch applied.
 */
export async function patchContentRowIfUnchanged(id, expectedUpdatedAt, patch) {
  const response = await request(
    `/rest/v1/content?id=eq.${encodeURIComponent(id)}&updated_at=eq.${encodeURIComponent(expectedUpdatedAt)}`,
    {
      method: 'PATCH',
      headers: {'Content-Type': 'application/json', Prefer: 'return=representation'},
      body: JSON.stringify({...patch, updated_at: new Date().toISOString()}),
    },
  )
  const rows = await response.json()
  return rows.length > 0
}



/** Returns the stored row (with id and created_at) so the notification can link to it. */
export async function insertInquiry(row) {
  const response = await request('/rest/v1/inquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(row),
  })
  const rows = await response.json().catch(() => [])
  return Array.isArray(rows) ? rows[0] || null : null
}

export async function uploadReferenceImage(buffer, contentType, filename) {
  const path = `${randomUUID()}-${filename}`
  await request(`/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': contentType, 'x-upsert': 'false' },
    body: buffer,
  })
  return path
}

/** Newest first. Admin only: inquiries hold customer contact details. */
export async function listInquiries({limit = 500} = {}) {
  const params = new URLSearchParams({select: '*', order: 'created_at.desc', limit: String(limit)})
  const response = await request(`/rest/v1/inquiries?${params}`)
  return response.json()
}

/** @param {string} id a validated uuid */
export async function getInquiry(id) {
  const response = await request(`/rest/v1/inquiries?id=eq.${encodeURIComponent(id)}&select=*&limit=1`)
  const rows = await response.json()
  return rows[0] || null
}

/**
 * @param {string} id a validated uuid
 * @param {string} status a validated status
 */
export async function updateInquiryStatus(id, status) {
  const response = await request(`/rest/v1/inquiries?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {'Content-Type': 'application/json', Prefer: 'return=representation'},
    body: JSON.stringify({status}),
  })
  const rows = await response.json()
  return rows[0] || null
}

/** Short-lived link to a reference photo in the private bucket. Null if it cannot be signed. */
export async function signInquiryImage(path, expiresIn = 300) {
  const {url} = config()
  const response = await request(`/storage/v1/object/sign/${BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({expiresIn}),
  })
  const body = await response.json()
  return body.signedURL ? `${url}/storage/v1${body.signedURL}` : null
}

export async function keepAlive() {
  await request('/rest/v1/inquiries?select=id&limit=1')
}

/** Idempotent: revoking the same session twice keeps one row. */
export async function insertSessionRevocation(row) {
  await request('/rest/v1/session_revocations?on_conflict=jti', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal'},
    body: JSON.stringify(row),
  })
}

/** @param {string} jti */
export async function sessionRevocationExists(jti) {
  const response = await request(`/rest/v1/session_revocations?select=jti&jti=eq.${encodeURIComponent(jti)}&limit=1`)
  const rows = await response.json()
  return rows.length > 0
}

/** Drop revocations whose token would already be rejected for being expired. */
export async function pruneSessionRevocations() {
  const cutoff = encodeURIComponent(new Date().toISOString())
  await request(`/rest/v1/session_revocations?expires_at=lt.${cutoff}`, {
    method: 'DELETE',
    headers: {Prefer: 'return=minimal'},
  })
}
